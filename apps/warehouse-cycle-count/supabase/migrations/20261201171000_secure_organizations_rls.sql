-- Ensure the organization root table is not exposed without row-level security.
begin;
alter table warehouse.organizations enable row level security;
create policy organizations_read_current_org
on warehouse.organizations
for select to authenticated
using (id = warehouse.current_organization_id());
commit;
