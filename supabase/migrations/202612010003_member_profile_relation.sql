-- Add an explicit profile relationship so PostgREST can embed member display names.
alter table public.organization_members
  add constraint organization_members_profile_fk
  foreign key (user_id) references public.profiles(id) on delete cascade;
