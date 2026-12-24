-- Migration: advisor_hardening
-- Clears Supabase security-advisor findings that are not intentional.
--
-- 0011 function_search_path_mutable: pin search_path on the remaining
-- functions (bodies only use pg_catalog builtins or schema-qualified names).
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.set_friendships_updated_at() SET search_path = public;
ALTER FUNCTION public.set_rooms_updated_at() SET search_path = public;
ALTER FUNCTION public.online_tournament_topic_id(text) SET search_path = public;
ALTER FUNCTION public._online_participant_json(public.tournament_participants) SET search_path = public;

-- 0028/0029: cleanup_expired_relay_packages is a maintenance job (DELETE as
-- definer) with no client caller; only service_role keeps EXECUTE.
-- Guarded: relay_packages was created by hand in the hosted project and is not in
-- this repository, so a database rebuilt from it has no such function.
DO $$ BEGIN
  IF to_regprocedure('public.cleanup_expired_relay_packages()') IS NOT NULL THEN
    ALTER FUNCTION public.cleanup_expired_relay_packages() SET search_path = public;
    REVOKE EXECUTE ON FUNCTION public.cleanup_expired_relay_packages() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- 0028: claim_online_abandonment requires auth.uid(); guests are anonymous
-- *signed-in* users (role authenticated), so `anon` has no legitimate call.
-- Same rationale as 20260918000005_active_match_rpcs_revoke_anon.sql.
REVOKE EXECUTE ON FUNCTION public.claim_online_abandonment(uuid) FROM anon;

-- Intentionally left as flagged:
--   anon: get_email_for_credentials (username login, pre-session),
--         record_download_event (public downloads page).
--   authenticated: every other SECURITY DEFINER RPC is called by a client
--   service, and can_view/can_publish_online_tournament + online_tournament_topic_id
--   are evaluated inside RLS policies, which need EXECUTE for the caller.
