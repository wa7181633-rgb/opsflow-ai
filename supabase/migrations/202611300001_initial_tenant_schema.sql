-- OpsFlow AI: initial tenant-scoped data model.
-- Apply with Supabase CLI: supabase db push
create extension if not exists pgcrypto;

create type public.org_role as enum ('owner', 'admin', 'manager', 'auditor', 'assignee', 'reviewer');
create type public.audit_status as enum ('planned', 'in_progress', 'completed', 'cancelled');
create type public.finding_severity as enum ('critical', 'major', 'minor', 'observation');
create type public.finding_status as enum ('open', 'assigned', 'in_progress', 'under_review', 'closed', 'reopened');
create type public.capa_status as enum ('draft', 'in_progress', 'submitted', 'rejected', 'approved', 'closed');
create type public.verification_decision as enum ('approved', 'rejected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  country char(2) not null default 'PK',
  timezone text not null default 'Asia/Karachi',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id),
  unique (organization_id, id)
);

create table public.audits (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  audit_number text not null,
  title text not null check (char_length(title) between 2 and 200),
  audit_type text not null default 'internal',
  department text,
  audit_date date,
  auditor_id uuid references auth.users(id) on delete set null,
  status public.audit_status not null default 'planned',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, audit_number)
);

create table public.audit_findings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  audit_id uuid not null,
  finding_number text not null,
  title text not null check (char_length(title) between 2 and 200),
  description text not null,
  severity public.finding_severity not null default 'minor',
  department text,
  assigned_to uuid references auth.users(id) on delete set null,
  due_date date,
  status public.finding_status not null default 'open',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, finding_number),
  foreign key (organization_id, audit_id) references public.audits(organization_id, id) on delete cascade
);

create table public.capa_actions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  finding_id uuid not null,
  root_cause text,
  correction text,
  corrective_action text,
  preventive_action text,
  responsible_user_id uuid references auth.users(id) on delete set null,
  reviewer_id uuid references auth.users(id) on delete set null,
  target_date date,
  status public.capa_status not null default 'draft',
  submitted_at timestamptz,
  verified_at timestamptz,
  closed_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, finding_id) references public.audit_findings(organization_id, id) on delete cascade,
  check (reviewer_id is null or reviewer_id <> responsible_user_id)
);

create table public.capa_evidence (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  capa_action_id uuid not null,
  uploaded_by uuid not null references auth.users(id),
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  created_at timestamptz not null default now(),
  foreign key (organization_id, capa_action_id) references public.capa_actions(organization_id, id) on delete cascade,
  unique (organization_id, storage_path)
);

create table public.capa_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  capa_action_id uuid not null,
  user_id uuid not null references auth.users(id),
  comment text not null check (char_length(comment) between 1 and 5000),
  created_at timestamptz not null default now(),
  foreign key (organization_id, capa_action_id) references public.capa_actions(organization_id, id) on delete cascade
);

create table public.capa_verifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  capa_action_id uuid not null,
  reviewer_id uuid not null references auth.users(id),
  decision public.verification_decision not null,
  verification_notes text not null,
  verified_at timestamptz not null default now(),
  foreign key (organization_id, capa_action_id) references public.capa_actions(organization_id, id) on delete cascade
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create index organization_members_user_idx on public.organization_members(user_id, status);
create index audits_org_status_date_idx on public.audits(organization_id, status, audit_date desc);
create index findings_org_status_due_idx on public.audit_findings(organization_id, status, due_date);
create index findings_assignee_idx on public.audit_findings(assigned_to, status);
create index capa_org_status_target_idx on public.capa_actions(organization_id, status, target_date);
create index activity_org_entity_idx on public.activity_logs(organization_id, entity_type, entity_id, created_at desc);

-- SECURITY DEFINER helpers avoid recursive RLS evaluation on organization_members.
create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

create or replace function public.has_org_role(target_org uuid, allowed_roles public.org_role[])
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.role = any(allowed_roles)
  );
$$;

revoke all on function public.is_org_member(uuid) from public;
revoke all on function public.has_org_role(uuid, public.org_role[]) from public;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, public.org_role[]) to authenticated;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.audits enable row level security;
alter table public.audit_findings enable row level security;
alter table public.capa_actions enable row level security;
alter table public.capa_evidence enable row level security;
alter table public.capa_comments enable row level security;
alter table public.capa_verifications enable row level security;
alter table public.activity_logs enable row level security;

create policy "profiles_select_self_or_org_colleagues" on public.profiles
for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from public.organization_members mine
    join public.organization_members theirs on theirs.organization_id = mine.organization_id
    where mine.user_id = (select auth.uid()) and mine.status = 'active'
      and theirs.user_id = profiles.id and theirs.status = 'active'
  )
);
create policy "profiles_update_self" on public.profiles
for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "organizations_select_member" on public.organizations
for select to authenticated using (public.is_org_member(id));
create policy "organizations_update_admin" on public.organizations
for update to authenticated using (public.has_org_role(id, array['owner','admin']::public.org_role[]))
with check (public.has_org_role(id, array['owner','admin']::public.org_role[]));

create policy "members_select_same_org" on public.organization_members
for select to authenticated using (public.is_org_member(organization_id));
create policy "members_manage_admin" on public.organization_members
for all to authenticated
using (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]))
with check (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]));

create policy "audits_select_member" on public.audits for select to authenticated
using (public.is_org_member(organization_id));
create policy "audits_insert_manager" on public.audits for insert to authenticated
with check (public.has_org_role(organization_id, array['owner','admin','manager','auditor']::public.org_role[]) and created_by = (select auth.uid()));
create policy "audits_update_manager" on public.audits for update to authenticated
using (public.has_org_role(organization_id, array['owner','admin','manager','auditor']::public.org_role[]))
with check (public.has_org_role(organization_id, array['owner','admin','manager','auditor']::public.org_role[]));

create policy "findings_select_member" on public.audit_findings for select to authenticated
using (public.is_org_member(organization_id));
create policy "findings_insert_authorized" on public.audit_findings for insert to authenticated
with check (public.has_org_role(organization_id, array['owner','admin','manager','auditor']::public.org_role[]) and created_by = (select auth.uid()));
create policy "findings_update_authorized" on public.audit_findings for update to authenticated
using (public.has_org_role(organization_id, array['owner','admin','manager','auditor']::public.org_role[]))
with check (public.has_org_role(organization_id, array['owner','admin','manager','auditor']::public.org_role[]));

create policy "capa_select_member" on public.capa_actions for select to authenticated
using (public.is_org_member(organization_id));
create policy "capa_insert_manager" on public.capa_actions for insert to authenticated
with check (public.has_org_role(organization_id, array['owner','admin','manager','auditor']::public.org_role[]) and created_by = (select auth.uid()));
create policy "capa_update_assignee_or_manager" on public.capa_actions for update to authenticated
using (responsible_user_id = (select auth.uid()) or public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[]))
with check (public.is_org_member(organization_id));

create policy "evidence_select_member" on public.capa_evidence for select to authenticated
using (public.is_org_member(organization_id));
create policy "evidence_insert_uploader" on public.capa_evidence for insert to authenticated
with check (public.is_org_member(organization_id) and uploaded_by = (select auth.uid()));

create policy "comments_select_member" on public.capa_comments for select to authenticated
using (public.is_org_member(organization_id));
create policy "comments_insert_member" on public.capa_comments for insert to authenticated
with check (public.is_org_member(organization_id) and user_id = (select auth.uid()));

create policy "verifications_select_member" on public.capa_verifications for select to authenticated
using (public.is_org_member(organization_id));
create policy "verifications_insert_reviewer" on public.capa_verifications for insert to authenticated
with check (
  reviewer_id = (select auth.uid())
  and public.has_org_role(organization_id, array['owner','admin','manager','reviewer']::public.org_role[])
  and exists (
    select 1 from public.capa_actions c
    where c.id = capa_action_id and c.organization_id = capa_verifications.organization_id
      and c.responsible_user_id <> (select auth.uid())
  )
);

create policy "activity_select_member" on public.activity_logs for select to authenticated
using (public.is_org_member(organization_id));
-- No authenticated INSERT/UPDATE/DELETE policy: application writes audit events through
-- a narrowly scoped server-side transaction/function in a later milestone.
