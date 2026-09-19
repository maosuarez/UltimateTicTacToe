-- Migration: active_match_rpcs_revoke_anon
-- Same gap as 20260918000004, one layer up: this project's default
-- privileges grant EXECUTE to `anon` on every new function too, so the
-- earlier "REVOKE FROM PUBLIC; GRANT TO authenticated" pattern in
-- 20260918000003 left `anon` still able to call all five public RPCs
-- (confirmed via the Supabase security advisor against a live project).
-- Guests have no auth.uid() and no profiles row — there is no legitimate
-- anon call to any of these — so revoke explicitly.
REVOKE EXECUTE ON FUNCTION public.start_online_match(uuid, uuid, text, text, text, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.submit_online_move(uuid, integer, integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.resign_online_match(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.claim_online_timeout(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_active_match() FROM anon;
