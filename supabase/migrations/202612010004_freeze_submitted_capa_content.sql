-- Freeze CAPA action-plan content while it is awaiting independent review or already closed.
drop policy if exists "capa_update_assignee_or_manager" on public.capa_actions;
create policy "capa_update_assignee_or_manager" on public.capa_actions
for update to authenticated
using (
  status in ('in_progress','rejected')
  and (
    responsible_user_id = (select auth.uid())
    or public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[])
  )
)
with check (
  status in ('in_progress','rejected')
  and public.is_org_member(organization_id)
);
