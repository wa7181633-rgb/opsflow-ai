-- Tighten direct table access while workflow commands are implemented.
-- CAPA status, reviewer, verification and closure fields must only be changed by
-- trusted server-side transition functions (introduced in the workflow milestone).
revoke update on table public.capa_actions from authenticated;
grant update (
  root_cause,
  correction,
  corrective_action,
  preventive_action,
  target_date
) on table public.capa_actions to authenticated;

drop policy if exists "verifications_insert_reviewer" on public.capa_verifications;
create policy "verifications_insert_reviewer" on public.capa_verifications
for insert to authenticated
with check (
  reviewer_id = (select auth.uid())
  and public.has_org_role(organization_id, array['owner','admin','manager','reviewer']::public.org_role[])
  and exists (
    select 1 from public.capa_actions c
    where c.id = capa_action_id
      and c.organization_id = capa_verifications.organization_id
      and c.status = 'submitted'
      and c.responsible_user_id <> (select auth.uid())
  )
);
