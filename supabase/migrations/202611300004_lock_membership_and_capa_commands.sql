-- Prevent privilege escalation through direct membership writes.
drop policy if exists "members_manage_admin" on public.organization_members;
revoke insert, update, delete on table public.organization_members from authenticated;
grant select on table public.organization_members to authenticated;

-- CAPA creation defaults to draft; privileged workflow fields are server-controlled.
revoke insert on table public.capa_actions from authenticated;
grant insert (
  organization_id,
  finding_id,
  root_cause,
  correction,
  corrective_action,
  preventive_action,
  responsible_user_id,
  target_date,
  created_by
) on table public.capa_actions to authenticated;

-- Verification records are written atomically with state transitions by a trusted RPC.
revoke insert, update, delete on table public.capa_verifications from authenticated;
grant select on table public.capa_verifications to authenticated;
