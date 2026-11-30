-- Auth profile bootstrap and secure first-workspace provisioning.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.create_organization(
  org_name text,
  org_slug text,
  org_country text default 'PK',
  org_timezone text default 'Asia/Karachi'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if length(trim(org_name)) < 2 or length(trim(org_name)) > 120 then
    raise exception 'Organization name must be 2-120 characters' using errcode = '22023';
  end if;

  if org_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(org_slug) not between 2 and 60 then
    raise exception 'Invalid organization slug' using errcode = '22023';
  end if;

  if length(org_country) <> 2 then
    raise exception 'Country must be an ISO alpha-2 code' using errcode = '22023';
  end if;

  insert into public.organizations (name, slug, country, timezone)
  values (trim(org_name), org_slug, upper(org_country), org_timezone)
  returning id into new_org_id;

  insert into public.organization_members (organization_id, user_id, role, status)
  values (new_org_id, actor_id, 'owner', 'active');

  return new_org_id;
end;
$$;

revoke all on function public.create_organization(text, text, text, text) from public;
grant execute on function public.create_organization(text, text, text, text) to authenticated;
