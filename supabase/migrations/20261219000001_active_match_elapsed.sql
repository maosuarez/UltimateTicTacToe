-- get_active_match also returns how long the match has lasted, so a client that
-- resumes it shows the real duration instead of one counted from the reload.
-- Apply before releasing the clients; they fall back to an estimate without it.
-- To roll back, restore the function of 20261218000007 (CREATE OR REPLACE keeps
-- its grants).

-- ─── get_active_match: adds elapsedSeconds ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_active_match()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m       record;
  v_moves jsonb;
BEGIN
  SELECT * INTO m FROM public.active_matches
  WHERE player_x_id = auth.uid() OR player_o_id = auth.uid()
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'moveNumber', move_number, 'player', player, 'sb', sb, 'cell', cell
  ) ORDER BY move_number) INTO v_moves
  FROM public.active_match_moves
  WHERE match_id = m.id;

  RETURN jsonb_build_object(
    'id', m.id,
    'playerXId', m.player_x_id,
    'playerOId', m.player_o_id,
    'playerXName', m.player_x_name,
    'playerOName', m.player_o_name,
    'currentTurn', m.current_turn,
    'timeRemainingX', m.time_remaining_x,
    'timeRemainingO', m.time_remaining_o,
    'lastTurnStartedAt', m.last_turn_started_at,
    -- Measured here so that a client with a wrong clock still resumes right.
    'turnElapsedSeconds', GREATEST(0, EXTRACT(EPOCH FROM (now() - m.last_turn_started_at))::integer),
    'elapsedSeconds', GREATEST(0, EXTRACT(EPOCH FROM (now() - m.started_at))::integer),
    'baseSeconds', m.base_seconds,
    'incrementSeconds', m.increment_seconds,
    'isUnlimited', m.is_unlimited,
    'isRated', m.is_rated,
    'moveCount', m.move_count,
    'moves', COALESCE(v_moves, '[]'::jsonb)
  );
END;
$$;
