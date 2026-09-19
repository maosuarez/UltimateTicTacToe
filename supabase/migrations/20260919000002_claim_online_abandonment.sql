-- Migration: claim_online_abandonment
-- Sixth entry point for an authoritative online match: lets a still-present
-- participant claim a win once their opponent has been absent from the
-- match's Supabase Realtime Presence channel for the client-enforced 30s
-- grace period (see apps/*/src/hooks/useOnlineGame.ts's presence-watch
-- effect). Same SECURITY DEFINER / SET search_path = public / row-locking
-- shape as resign_online_match (20260918000003_active_match_rpcs.sql), but
-- the caller is the winner, not the resigner — the *other* participant is
-- recorded as having abandoned the match.

CREATE OR REPLACE FUNCTION public.claim_online_abandonment(p_match_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m        record;
  v_winner text;
BEGIN
  SELECT * INTO m FROM public.active_matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_FINISHED';
  END IF;

  IF auth.uid() = m.player_x_id THEN
    v_winner := 'x';
  ELSIF auth.uid() = m.player_o_id THEN
    v_winner := 'o';
  ELSE
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  PERFORM public._finish_active_match(p_match_id, v_winner, 'abandonment');

  RETURN jsonb_build_object('ok', true, 'winner', v_winner, 'termination_reason', 'abandonment', 'match_id', p_match_id);
END;
$$;

-- ─── Grants ──────────────────────────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public.claim_online_abandonment(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_online_abandonment(uuid) TO authenticated;
