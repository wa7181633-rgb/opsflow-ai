-- Warehouse Cycle Count: initial schema
-- Dedicated Supabase project: warehouse-cycle-count
-- All application tables live in the "warehouse" schema.
-- Apply through Supabase CLI or SQL Editor after reviewing this migration.

begin;

create extension if not exists pgcrypto;

create schema if not exists warehouse;
grant usage on schema warehouse to authenticated, service_role;
grant usage on schema warehouse to anon;

create type warehouse.app_role as enum ('admin','warehouse_manager','supervisor','counter','auditor');
create type warehouse.inventory_status as enum ('available','hold','blocked','issued','transferred','consumed');
create type warehouse.import_status as enum ('uploaded','validated','rejected','committed');
create type warehouse.session_status as enum ('draft','ready','in_progress','recount_required','under_review','approved','closed','cancelled');
create type warehouse.scan_result as enum ('expected','duplicate','unexpected','wrong_location');
create type warehouse.unit_result_status as enum ('found','missing','unexpected','weight_variance','pending');

create table warehouse.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table warehouse.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references warehouse.organizations(id),
  display_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table warehouse.warehouses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  code text not null,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, code),
  unique (id, organization_id)
);

create table warehouse.warehouse_locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  warehouse_id uuid not null,
  code text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (warehouse_id, organization_id) references warehouse.warehouses(id, organization_id),
  unique (warehouse_id, code),
  unique (id, warehouse_id, organization_id)
);

create table warehouse.user_warehouse_access (
  user_id uuid not null references warehouse.profiles(user_id) on delete cascade,
  warehouse_id uuid not null references warehouse.warehouses(id) on delete cascade,
  role warehouse.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, warehouse_id)
);

create table warehouse.items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  item_code text not null,
  description text not null,
  default_uom text not null default 'KG',
  created_at timestamptz not null default now(),
  unique (organization_id, item_code),
  unique (id, organization_id)
);

create table warehouse.inventory_lots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  item_id uuid not null,
  lot_number text,
  po_number text,
  customer text,
  color_shade text,
  process text,
  created_at timestamptz not null default now(),
  foreign key (item_id, organization_id) references warehouse.items(id, organization_id),
  unique (id, organization_id)
);

create table warehouse.inventory_units (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  warehouse_id uuid not null,
  location_id uuid,
  item_id uuid not null,
  lot_id uuid,
  barcode varchar(128) not null,
  bag_weight_kg numeric(12,3) not null check (bag_weight_kg > 0),
  uom text not null default 'KG',
  inventory_status warehouse.inventory_status not null default 'available',
  source_import_row_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (warehouse_id, organization_id) references warehouse.warehouses(id, organization_id),
  foreign key (item_id, organization_id) references warehouse.items(id, organization_id),
  foreign key (lot_id, organization_id) references warehouse.inventory_lots(id, organization_id),
  foreign key (location_id, warehouse_id, organization_id) references warehouse.warehouse_locations(id, warehouse_id, organization_id),
  unique (organization_id, barcode),
  unique (id, organization_id)
);

create table warehouse.inventory_import_batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  uploaded_by uuid not null references warehouse.profiles(user_id),
  file_name text not null,
  file_sha256 text,
  status warehouse.import_status not null default 'uploaded',
  total_rows integer not null default 0 check (total_rows >= 0),
  valid_rows integer not null default 0 check (valid_rows >= 0),
  invalid_rows integer not null default 0 check (invalid_rows >= 0),
  created_at timestamptz not null default now(),
  committed_at timestamptz
);

create table warehouse.inventory_import_rows (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references warehouse.inventory_import_batches(id) on delete cascade,
  row_number integer not null check (row_number > 0),
  raw_data jsonb not null,
  validation_errors jsonb not null default '[]'::jsonb,
  normalized_data jsonb,
  created_at timestamptz not null default now(),
  unique (batch_id, row_number)
);

alter table warehouse.inventory_units
  add constraint inventory_units_source_import_row_fk
  foreign key (source_import_row_id) references warehouse.inventory_import_rows(id);

create table warehouse.inventory_snapshots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  warehouse_id uuid not null,
  created_by uuid not null references warehouse.profiles(user_id),
  snapshot_at timestamptz not null default now(),
  source_import_batch_id uuid references warehouse.inventory_import_batches(id),
  notes text,
  foreign key (warehouse_id, organization_id) references warehouse.warehouses(id, organization_id),
  unique (id, organization_id)
);

create table warehouse.inventory_snapshot_units (
  snapshot_id uuid not null references warehouse.inventory_snapshots(id) on delete cascade,
  inventory_unit_id uuid not null,
  organization_id uuid not null,
  barcode varchar(128) not null,
  item_id uuid not null,
  lot_id uuid,
  location_id uuid,
  expected_weight_kg numeric(12,3) not null,
  uom text not null,
  primary key (snapshot_id, inventory_unit_id),
  foreign key (inventory_unit_id, organization_id) references warehouse.inventory_units(id, organization_id)
);

create table warehouse.cycle_count_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  warehouse_id uuid not null,
  snapshot_id uuid,
  name text not null,
  status warehouse.session_status not null default 'draft',
  blind_count boolean not null default true,
  created_by uuid not null references warehouse.profiles(user_id),
  started_at timestamptz,
  submitted_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (warehouse_id, organization_id) references warehouse.warehouses(id, organization_id),
  foreign key (snapshot_id, organization_id) references warehouse.inventory_snapshots(id, organization_id),
  unique (id, organization_id)
);

create table warehouse.cycle_count_assignments (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  organization_id uuid not null,
  user_id uuid not null references warehouse.profiles(user_id),
  location_id uuid,
  assigned_by uuid not null references warehouse.profiles(user_id),
  created_at timestamptz not null default now(),
  foreign key (session_id, organization_id) references warehouse.cycle_count_sessions(id, organization_id) on delete cascade,
  unique (session_id, user_id, location_id)
);

create table warehouse.cycle_count_scans (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  organization_id uuid not null,
  scanned_by uuid not null references warehouse.profiles(user_id),
  barcode varchar(128) not null,
  scan_result warehouse.scan_result not null,
  inventory_unit_id uuid,
  scanned_at timestamptz not null default now(),
  device_scan_id text,
  device_metadata jsonb not null default '{}'::jsonb,
  foreign key (session_id, organization_id) references warehouse.cycle_count_sessions(id, organization_id) on delete cascade,
  foreign key (inventory_unit_id, organization_id) references warehouse.inventory_units(id, organization_id),
  unique (scanned_by, device_scan_id)
);

create table warehouse.cycle_count_unit_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  organization_id uuid not null,
  inventory_unit_id uuid,
  barcode varchar(128) not null,
  status warehouse.unit_result_status not null default 'pending',
  counted_weight_kg numeric(12,3) check (counted_weight_kg is null or counted_weight_kg > 0),
  counted_by uuid references warehouse.profiles(user_id),
  counted_at timestamptz,
  verified_by uuid references warehouse.profiles(user_id),
  verified_at timestamptz,
  notes text,
  foreign key (session_id, organization_id) references warehouse.cycle_count_sessions(id, organization_id) on delete cascade,
  foreign key (inventory_unit_id, organization_id) references warehouse.inventory_units(id, organization_id),
  unique (session_id, barcode)
);

create table warehouse.stock_variances (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  organization_id uuid not null,
  barcode varchar(128) not null,
  variance_type text not null check (variance_type in ('missing','unexpected','weight_variance')),
  expected_weight_kg numeric(12,3),
  counted_weight_kg numeric(12,3),
  variance_weight_kg numeric(12,3),
  status text not null default 'open' check (status in ('open','recount_required','resolved','accepted')),
  created_at timestamptz not null default now(),
  foreign key (session_id, organization_id) references warehouse.cycle_count_sessions(id, organization_id) on delete cascade
);

create table warehouse.approval_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  session_id uuid not null,
  action text not null check (action in ('submit','approve','reject','close')),
  actor_id uuid not null references warehouse.profiles(user_id),
  comments text,
  created_at timestamptz not null default now(),
  foreign key (session_id, organization_id) references warehouse.cycle_count_sessions(id, organization_id) on delete cascade
);

create table warehouse.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references warehouse.organizations(id),
  inventory_unit_id uuid not null,
  movement_type text not null check (movement_type in ('receipt','issue','transfer','status_change','adjustment')),
  from_warehouse_id uuid,
  to_warehouse_id uuid,
  reference_number text,
  occurred_at timestamptz not null default now(),
  recorded_by uuid references warehouse.profiles(user_id),
  metadata jsonb not null default '{}'::jsonb,
  foreign key (inventory_unit_id, organization_id) references warehouse.inventory_units(id, organization_id)
);

create table warehouse.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references warehouse.organizations(id),
  actor_id uuid references warehouse.profiles(user_id),
  action text not null,
  entity_table text not null,
  entity_id text,
  occurred_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);

create index inventory_units_warehouse_location_idx on warehouse.inventory_units(warehouse_id, location_id);
create index inventory_units_item_lot_idx on warehouse.inventory_units(item_id, lot_id);
create index inventory_units_barcode_idx on warehouse.inventory_units(barcode);
create index import_rows_batch_idx on warehouse.inventory_import_rows(batch_id);
create index snapshot_units_barcode_idx on warehouse.inventory_snapshot_units(snapshot_id, barcode);
create index count_sessions_status_idx on warehouse.cycle_count_sessions(warehouse_id, status);
create index count_scans_session_barcode_idx on warehouse.cycle_count_scans(session_id, barcode);
create index count_results_session_status_idx on warehouse.cycle_count_unit_results(session_id, status);
create index audit_logs_org_time_idx on warehouse.audit_logs(organization_id, occurred_at desc);

create or replace function warehouse.current_organization_id()
returns uuid
language sql
stable
security definer
set search_path = warehouse, public
as $$
  select p.organization_id
  from warehouse.profiles p
  where p.user_id = auth.uid() and p.is_active = true
  limit 1
$$;

create or replace function warehouse.has_warehouse_role(target_warehouse_id uuid, allowed_roles warehouse.app_role[] default null)
returns boolean
language sql
stable
security definer
set search_path = warehouse, public
as $$
  select exists (
    select 1
    from warehouse.user_warehouse_access a
    join warehouse.profiles p on p.user_id = a.user_id
    where a.user_id = auth.uid()
      and a.warehouse_id = target_warehouse_id
      and p.is_active = true
      and (allowed_roles is null or a.role = any(allowed_roles))
  )
$$;

create or replace function warehouse.has_organization_role(allowed_roles warehouse.app_role[])
returns boolean
language sql
stable
security definer
set search_path = warehouse, public
as $$
  select exists (
    select 1
    from warehouse.user_warehouse_access a
    join warehouse.profiles p on p.user_id = a.user_id
    where a.user_id = auth.uid()
      and p.organization_id = warehouse.current_organization_id()
      and p.is_active = true
      and a.role = any(allowed_roles)
  )
$$;

revoke all on function warehouse.current_organization_id() from public;
revoke all on function warehouse.has_warehouse_role(uuid, warehouse.app_role[]) from public;
grant execute on function warehouse.current_organization_id() to authenticated;
grant execute on function warehouse.has_warehouse_role(uuid, warehouse.app_role[]) to authenticated;
revoke all on function warehouse.has_organization_role(warehouse.app_role[]) from public;
grant execute on function warehouse.has_organization_role(warehouse.app_role[]) to authenticated;
grant usage, select on all sequences in schema warehouse to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','warehouses','warehouse_locations','user_warehouse_access','items',
    'inventory_lots','inventory_units','inventory_import_batches','inventory_import_rows',
    'inventory_snapshots','inventory_snapshot_units','cycle_count_sessions',
    'cycle_count_assignments','cycle_count_scans','cycle_count_unit_results',
    'stock_variances','approval_records','inventory_movements','audit_logs'
  ] loop
    execute format('alter table warehouse.%I enable row level security', t);
    execute format('grant select, insert, update, delete on warehouse.%I to authenticated', t);
  end loop;
end $$;

create policy profiles_read_self_or_org_admin on warehouse.profiles
for select to authenticated
using (user_id = auth.uid() or (organization_id = warehouse.current_organization_id()
  and warehouse.has_organization_role(array['admin','warehouse_manager']::warehouse.app_role[])));

create policy profiles_update_admin on warehouse.profiles
for update to authenticated
using (organization_id = warehouse.current_organization_id()
  and warehouse.has_organization_role(array['admin']::warehouse.app_role[]))
with check (organization_id = warehouse.current_organization_id());

create policy warehouses_org_access on warehouse.warehouses
for all to authenticated
using (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(id))
with check (organization_id = warehouse.current_organization_id());

create policy locations_org_access on warehouse.warehouse_locations
for all to authenticated
using (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(warehouse_id))
with check (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(warehouse_id));

create policy access_read_self_or_admin on warehouse.user_warehouse_access
for select to authenticated
using (user_id = auth.uid() or warehouse.has_organization_role(array['admin']::warehouse.app_role[]));

create policy access_manage_admin on warehouse.user_warehouse_access
for all to authenticated
using (exists (select 1 from warehouse.user_warehouse_access x where x.user_id = auth.uid() and x.role = 'admin'))
with check (exists (select 1 from warehouse.user_warehouse_access x where x.user_id = auth.uid() and x.role = 'admin'));

create policy items_org_access on warehouse.items
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy lots_org_access on warehouse.inventory_lots
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy inventory_units_warehouse_access on warehouse.inventory_units
for all to authenticated
using (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(warehouse_id))
with check (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(warehouse_id));

create policy import_batches_org_access on warehouse.inventory_import_batches
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy import_rows_batch_org_access on warehouse.inventory_import_rows
for all to authenticated
using (exists (select 1 from warehouse.inventory_import_batches b where b.id = batch_id and b.organization_id = warehouse.current_organization_id()))
with check (exists (select 1 from warehouse.inventory_import_batches b where b.id = batch_id and b.organization_id = warehouse.current_organization_id()));

create policy snapshots_warehouse_access on warehouse.inventory_snapshots
for all to authenticated
using (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(warehouse_id))
with check (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(warehouse_id));

create policy snapshot_units_org_access on warehouse.inventory_snapshot_units
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy sessions_warehouse_access on warehouse.cycle_count_sessions
for all to authenticated
using (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(warehouse_id))
with check (organization_id = warehouse.current_organization_id() and warehouse.has_warehouse_role(warehouse_id));

create policy assignments_org_access on warehouse.cycle_count_assignments
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy scans_org_access on warehouse.cycle_count_scans
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy results_org_access on warehouse.cycle_count_unit_results
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy variances_org_access on warehouse.stock_variances
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy approvals_org_access on warehouse.approval_records
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy movements_org_access on warehouse.inventory_movements
for all to authenticated
using (organization_id = warehouse.current_organization_id())
with check (organization_id = warehouse.current_organization_id());

create policy audit_logs_read_org on warehouse.audit_logs
for select to authenticated
using (organization_id = warehouse.current_organization_id());

commit;
