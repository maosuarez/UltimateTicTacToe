-- Migration: active_match_rpcs_lockdown_internal_fns
-- Fix found by running the Supabase security advisor against a live project
-- after applying 20260918000003: `REVOKE EXECUTE ... FROM PUBLIC` alone did
-- NOT lock down `_ttt_line_winner`/`_finish_active_match` on this project —
-- the advisor showed both still callable by `anon` and `authenticated` via
-- their /rest/v1/rpc/ endpoints. This project's schema grants EXECUTE on
-- every new function directly to those two roles (not only to PUBLIC), so a
-- PUBLIC-only revoke leaves the separate per-role grant untouched. Revoking
-- from `anon, authenticated` by name closes it — the two internal helpers
-- were the actual privilege-escalation risk: calling `_finish_active_match`
-- directly would let any authenticated (or even anonymous) caller archive
-- ANY in-progress match with an arbitrary fabricated winner, unauthenticated
-- by any RLS or participant check, the exact class of integrity bug this
-- whole change exists to close.
--
-- Also pins search_path on `_ttt_line_winner` (flagged separately by the
-- advisor as "Function Search Path Mutable") — it takes no table input so
-- the practical risk was low, but there's no reason to leave it unset.

CREATE OR REPLACE FUNCTION public._ttt_line_winner(cells text[])
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT cells[a] FROM (
    VALUES (1,2,3),(4,5,6),(7,8,9),(1,4,7),(2,5,8),(3,6,9),(1,5,9),(3,5,7)
  ) AS lines(a,b,c)
  WHERE cells[a] IS NOT NULL AND cells[a] = cells[b] AND cells[b] = cells[c]
  LIMIT 1
$$;

REVOKE EXECUTE ON FUNCTION public._ttt_line_winner(text[]) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._finish_active_match(uuid, text, text) FROM PUBLIC, anon, authenticated;
