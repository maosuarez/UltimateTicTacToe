-- Migration: lockdown_profile_provisioning_fns
-- handle_new_user is SECURITY DEFINER and, via this project's default
-- privileges, was EXECUTE-able by PUBLIC/anon/authenticated and exposed as
-- /rest/v1/rpc/handle_new_user (Supabase security advisor 0028/0029).
-- It is only meant to run as the auth.users AFTER INSERT trigger; Postgres
-- does not check EXECUTE when a trigger fires, so revoking is safe.
-- sanitize_username_candidate is an internal helper of that trigger; no
-- client calls it, so it is locked down too.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sanitize_username_candidate(text) FROM PUBLIC, anon, authenticated;
