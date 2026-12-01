-- Fix recursive admin access policy and keep role checks behind SECURITY DEFINER.
begin;
drop policy if exists access_manage_admin on warehouse.user_warehouse_access;
create policy access_manage_admin on warehouse.user_warehouse_access
for all to authenticated
using (warehouse.has_organization_role(array['admin']::warehouse.app_role[]))
with check (warehouse.has_organization_role(array['admin']::warehouse.app_role[]));
commit;
