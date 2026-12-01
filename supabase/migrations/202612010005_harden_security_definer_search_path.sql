-- Harden SECURITY DEFINER helper/trigger/provisioning functions against search_path shadowing.
alter function public.is_org_member(uuid) set search_path = public, pg_temp;
alter function public.has_org_role(uuid, public.org_role[]) set search_path = public, pg_temp;
alter function public.handle_new_user() set search_path = public, pg_temp;
alter function public.create_organization(text, text, text, text) set search_path = public, pg_temp;
