-- CAPA command API: all privileged state transitions are atomic and server-controlled.
-- SECURITY DEFINER functions use a fixed search_path and derive actor identity from auth.uid().

create or replace function public.create_capa_for_finding(
  target_finding_id uuid,
  assigned_user_id uuid,
  reviewer_user_id uuid,
  action_target_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  org_id uuid;
  new_capa_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select f.organization_id into org_id
  from public.audit_findings f
  where f.id = target_finding_id;

  if org_id is null then
    raise exception 'Finding not found' using errcode = 'P0002';
  end if;

  if not public.has_org_role(org_id, array['owner','admin','manager','auditor']::public.org_role[]) then
    raise exception 'Insufficient permission to create CAPA' using errcode = '42501';
  end if;

  if assigned_user_id = reviewer_user_id then
    raise exception 'Assignee and reviewer must be different users' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.organization_members m
    where m.organization_id = org_id and m.user_id = assigned_user_id and m.status = 'active'
  ) or not exists (
    select 1 from public.organization_members m
    where m.organization_id = org_id and m.user_id = reviewer_user_id and m.status = 'active'
  ) then
    raise exception 'Assignee and reviewer must be active members of this organization' using errcode = '22023';
  end if;

  insert into public.capa_actions (
    organization_id, finding_id, responsible_user_id, reviewer_id,
    target_date, created_by, status
  ) values (
    org_id, target_finding_id, assigned_user_id, reviewer_user_id,
    action_target_date, actor_id, 'in_progress'
  ) returning id into new_capa_id;

  insert into public.activity_logs (organization_id, actor_id, entity_type, entity_id, action, new_values)
  values (org_id, actor_id, 'capa_action', new_capa_id, 'created',
    jsonb_build_object('finding_id', target_finding_id, 'assignee_id', assigned_user_id, 'reviewer_id', reviewer_user_id));

  update public.audit_findings set status = 'in_progress', updated_at = now()
  where id = target_finding_id and organization_id = org_id and status in ('open','assigned');

  return new_capa_id;
end;
$$;

create or replace function public.submit_capa_action(target_capa_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  capa public.capa_actions%rowtype;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into capa from public.capa_actions where id = target_capa_id for update;
  if not found then raise exception 'CAPA not found' using errcode = 'P0002'; end if;

  if actor_id <> capa.responsible_user_id then
    raise exception 'Only the assigned owner can submit this CAPA' using errcode = '42501';
  end if;
  if capa.status not in ('in_progress','rejected') then
    raise exception 'CAPA cannot be submitted from its current state' using errcode = '22023';
  end if;
  if coalesce(trim(capa.root_cause), '') = '' or
     coalesce(trim(capa.correction), '') = '' or
     coalesce(trim(capa.corrective_action), '') = '' then
    raise exception 'Root cause, correction and corrective action are required' using errcode = '22023';
  end if;

  update public.capa_actions
  set status = 'submitted', submitted_at = now(), updated_at = now()
  where id = target_capa_id;

  insert into public.activity_logs (organization_id, actor_id, entity_type, entity_id, action, old_values, new_values)
  values (capa.organization_id, actor_id, 'capa_action', target_capa_id, 'submitted',
    jsonb_build_object('status', capa.status), jsonb_build_object('status', 'submitted'));
end;
$$;

create or replace function public.review_capa_action(
  target_capa_id uuid,
  review_decision public.verification_decision,
  review_notes text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
  capa public.capa_actions%rowtype;
  next_status public.capa_status;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if length(trim(coalesce(review_notes, ''))) < 5 or length(review_notes) > 5000 then
    raise exception 'Review notes must be 5-5000 characters' using errcode = '22023';
  end if;

  select * into capa from public.capa_actions where id = target_capa_id for update;
  if not found then raise exception 'CAPA not found' using errcode = 'P0002'; end if;

  if actor_id <> capa.reviewer_id or actor_id = capa.responsible_user_id then
    raise exception 'Only the independent assigned reviewer can verify this CAPA' using errcode = '42501';
  end if;
  if capa.status <> 'submitted' then
    raise exception 'Only submitted CAPAs can be reviewed' using errcode = '22023';
  end if;

  next_status := case when review_decision = 'approved' then 'closed'::public.capa_status else 'rejected'::public.capa_status end;

  insert into public.capa_verifications (
    organization_id, capa_action_id, reviewer_id, decision, verification_notes
  ) values (
    capa.organization_id, target_capa_id, actor_id, review_decision, trim(review_notes)
  );

  update public.capa_actions
  set status = next_status,
      verified_at = case when review_decision = 'approved' then now() else verified_at end,
      closed_at = case when review_decision = 'approved' then now() else null end,
      updated_at = now()
  where id = target_capa_id;

  if review_decision = 'approved' then
    update public.audit_findings
    set status = 'closed', updated_at = now()
    where id = capa.finding_id and organization_id = capa.organization_id;
  else
    update public.audit_findings
    set status = 'in_progress', updated_at = now()
    where id = capa.finding_id and organization_id = capa.organization_id;
  end if;

  insert into public.activity_logs (organization_id, actor_id, entity_type, entity_id, action, old_values, new_values)
  values (capa.organization_id, actor_id, 'capa_action', target_capa_id,
    case when review_decision = 'approved' then 'verified_and_closed' else 'rejected_by_reviewer' end,
    jsonb_build_object('status', capa.status),
    jsonb_build_object('status', next_status, 'decision', review_decision));
end;
$$;

revoke all on function public.create_capa_for_finding(uuid, uuid, uuid, date) from public;
revoke all on function public.submit_capa_action(uuid) from public;
revoke all on function public.review_capa_action(uuid, public.verification_decision, text) from public;
grant execute on function public.create_capa_for_finding(uuid, uuid, uuid, date) to authenticated;
grant execute on function public.submit_capa_action(uuid) to authenticated;
grant execute on function public.review_capa_action(uuid, public.verification_decision, text) to authenticated;
