-- Migration: online_time_controls
-- Makes the increment and "no limit" real in online matches. Until now the
-- increment was only a label, and "no limit" was a 9999-second clock that the
-- server did enforce.
--
-- Works with older clients: they call start_online_match without the new
-- parameters (no increment) and write "no limit" as 9999 seconds. Newer
-- clients need it, so apply it before releasing them. To roll back, restore the
-- functions of 20260918000003 (with the grants of 20260918000005) and leave the
-- columns in place.

ALTER TABLE public.active_matches
  ADD COLUMN IF NOT EXISTS base_seconds      integer,
  ADD COLUMN IF NOT EXISTS increment_seconds integer NOT NULL DEFAULT 0
    CONSTRAINT active_matches_increment_range CHECK (increment_seconds BETWEEN 0 AND 60),
  ADD COLUMN IF NOT EXISTS is_unlimited      boolean NOT NULL DEFAULT false;

-- NULL in rooms listed by older clients and in unlimited ones: the room list
-- then falls back to the time_control label.
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS base_seconds      integer,
  ADD COLUMN IF NOT EXISTS increment_seconds integer;

-- ─── start_online_match ──────────────────────────────────────────────────────
-- Replaced, not overloaded: with both signatures, calls by named parameters
-- that omit the new ones would be ambiguous.
DROP FUNCTION IF EXISTS public.start_online_match(uuid, uuid, text, text, text, integer);

CREATE OR REPLACE FUNCTION public.start_online_match(
  p_match_id             uuid,
  p_opponent_id          uuid,
  p_my_side              text,
  p_my_name              text,
  p_opponent_name        text,
  p_time_control_seconds integer,
  p_increment_seconds    integer DEFAULT 0,
  p_unlimited            boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_x_id   uuid;
  v_o_id   uuid;
  v_x_name text;
  v_o_name text;
  -- Older clients write "no limit" as 9999 seconds.
  v_unlimited boolean := COALESCE(p_unlimited, false) OR p_time_control_seconds >= 9999;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;
  IF p_my_side NOT IN ('x', 'o') THEN
    RAISE EXCEPTION 'INVALID_TURN';
  END IF;
  IF p_opponent_id = v_caller THEN
    RAISE EXCEPTION 'INVALID_TURN';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.active_matches
    WHERE player_x_id IN (v_caller, p_opponent_id) OR player_o_id IN (v_caller, p_opponent_id)
  ) THEN
    RAISE EXCEPTION 'ALREADY_ACTIVE';
  END IF;

  IF p_my_side = 'x' THEN
    v_x_id := v_caller; v_o_id := p_opponent_id;
    v_x_name := p_my_name; v_o_name := p_opponent_name;
  ELSE
    v_o_id := v_caller; v_x_id := p_opponent_id;
    v_o_name := p_my_name; v_x_name := p_opponent_name;
  END IF;

  INSERT INTO public.active_matches (
    id, player_x_id, player_o_id, player_x_name, player_o_name,
    current_turn, time_remaining_x, time_remaining_o,
    base_seconds, increment_seconds, is_unlimited
  ) VALUES (
    p_match_id, v_x_id, v_o_id, v_x_name, v_o_name,
    'x', p_time_control_seconds, p_time_control_seconds,
    CASE WHEN v_unlimited THEN NULL ELSE p_time_control_seconds END,
    CASE WHEN v_unlimited THEN 0 ELSE COALESCE(p_increment_seconds, 0) END,
    v_unlimited
  );

  RETURN jsonb_build_object('ok', true, 'match_id', p_match_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.start_online_match(uuid, uuid, text, text, text, integer, integer, boolean) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.start_online_match(uuid, uuid, text, text, text, integer, integer, boolean) TO authenticated;

-- ─── submit_online_move ──────────────────────────────────────────────────────
-- This and the functions below keep their signature, and so their grants.
CREATE OR REPLACE FUNCTION public.submit_online_move(
  p_match_id    uuid,
  p_move_number integer,
  p_sb          integer,
  p_cell        integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m               record;
  v_mover         text;
  v_mover_id      uuid;
  v_elapsed       integer;
  v_new_remaining integer;
  v_sub_winner    text;
  v_meta_cells    text[];
  v_meta_full     boolean;
  v_meta_winner   text;
  v_game_over     boolean := false;
  v_winner_side   text;
  v_new_time_x    integer;
  v_new_time_o    integer;
BEGIN
  IF p_sb < 0 OR p_sb > 8 OR p_cell < 0 OR p_cell > 8 THEN
    RAISE EXCEPTION 'INVALID_TURN';
  END IF;

  SELECT * INTO m FROM public.active_matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_FINISHED';
  END IF;

  v_mover    := m.current_turn;
  v_mover_id := CASE WHEN v_mover = 'x' THEN m.player_x_id ELSE m.player_o_id END;

  IF auth.uid() IS DISTINCT FROM v_mover_id THEN
    RAISE EXCEPTION 'INVALID_TURN';
  END IF;

  -- A retried or double-submitted packet for a move already committed (or a
  -- move ahead of what this transaction expects) is dropped silently instead
  -- of raised, so the client can safely no-op on it.
  IF p_move_number <> m.move_count + 1 THEN
    RETURN jsonb_build_object('ok', false, 'ignored', true, 'reason', 'STALE_MOVE', 'move_count', m.move_count);
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.active_match_moves WHERE match_id = p_match_id AND sb = p_sb AND cell = p_cell
  ) THEN
    RAISE EXCEPTION 'INVALID_TURN';
  END IF;

  v_elapsed := GREATEST(0, EXTRACT(EPOCH FROM (now() - m.last_turn_started_at))::integer);
  v_new_remaining := CASE WHEN v_mover = 'x' THEN m.time_remaining_x ELSE m.time_remaining_o END;

  -- An unlimited clock stands still. Otherwise the increment is added only
  -- after the expiry check: it cannot save a player who ran out of time.
  IF NOT m.is_unlimited THEN
    v_new_remaining := GREATEST(0, v_new_remaining - v_elapsed);
    IF v_new_remaining = 0 THEN
      RAISE EXCEPTION 'TIME_EXPIRED';
    END IF;
    v_new_remaining := v_new_remaining + m.increment_seconds;
  END IF;

  INSERT INTO public.active_match_moves (match_id, move_number, player, sb, cell)
  VALUES (p_match_id, p_move_number, v_mover, p_sb, p_cell);

  v_new_time_x := CASE WHEN v_mover = 'x' THEN v_new_remaining ELSE m.time_remaining_x END;
  v_new_time_o := CASE WHEN v_mover = 'o' THEN v_new_remaining ELSE m.time_remaining_o END;

  UPDATE public.active_matches SET
    current_turn         = CASE WHEN v_mover = 'x' THEN 'o' ELSE 'x' END,
    time_remaining_x     = v_new_time_x,
    time_remaining_o     = v_new_time_o,
    last_turn_started_at = now(),
    move_count           = m.move_count + 1
  WHERE id = p_match_id;

  -- Re-derive every sub-board's winner/fullness straight from the ledger
  -- (never trusted from the client) to decide whether the grid is now won or
  -- drawn — mirrors packages/game-core/src/boardUtils.ts's checkWin/checkMetaWin.
  WITH sub AS (
    SELECT sb_idx,
      (SELECT array_agg(cell_val ORDER BY cell_idx)
         FROM generate_series(0, 8) AS cell_idx
         LEFT JOIN LATERAL (
           SELECT player AS cell_val FROM public.active_match_moves
           WHERE match_id = p_match_id AND sb = sb_idx AND cell = cell_idx
           LIMIT 1
         ) mv ON true
      ) AS cells
    FROM generate_series(0, 8) AS sb_idx
  ),
  sub_eval AS (
    SELECT sb_idx,
      public._ttt_line_winner(cells) AS winner,
      -- "full" is a reserved word in Postgres (FULL JOIN) — using it as a
      -- bare column alias breaks the parser (confirmed against a live
      -- instance: 42601 "syntax error at or near )" pointing at its use
      -- below), hence is_full instead.
      NOT EXISTS (SELECT 1 FROM unnest(cells) c WHERE c IS NULL) AS is_full
    FROM sub
  )
  SELECT
    (SELECT winner FROM sub_eval WHERE sb_idx = p_sb),
    array_agg(winner ORDER BY sb_idx),
    bool_and(winner IS NOT NULL OR is_full)
  INTO v_sub_winner, v_meta_cells, v_meta_full
  FROM sub_eval;

  v_meta_winner := public._ttt_line_winner(v_meta_cells);

  IF v_meta_winner IS NOT NULL THEN
    v_game_over := true;
    v_winner_side := v_meta_winner;
  ELSIF v_meta_full THEN
    v_game_over := true;
    v_winner_side := 'draw';
  END IF;

  IF v_game_over THEN
    PERFORM public._finish_active_match(p_match_id, v_winner_side, 'grid_victory');
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'move_count', m.move_count + 1,
    'next_turn', CASE WHEN v_mover = 'x' THEN 'o' ELSE 'x' END,
    'time_remaining_x', v_new_time_x,
    'time_remaining_o', v_new_time_o,
    'sub_winner', v_sub_winner,
    'game_over', v_game_over,
    'winner', v_winner_side
  );
END;
$$;

-- ─── claim_online_timeout ────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.claim_online_timeout(p_match_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m              record;
  v_elapsed      integer;
  v_expired_side text;
  v_winner       text;
BEGIN
  SELECT * INTO m FROM public.active_matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_FINISHED';
  END IF;

  IF auth.uid() IS DISTINCT FROM m.player_x_id AND auth.uid() IS DISTINCT FROM m.player_o_id THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  IF m.is_unlimited THEN
    RAISE EXCEPTION 'TIME_NOT_EXPIRED';
  END IF;

  v_elapsed := GREATEST(0, EXTRACT(EPOCH FROM (now() - m.last_turn_started_at))::integer);
  v_expired_side := m.current_turn;

  IF (CASE WHEN v_expired_side = 'x' THEN m.time_remaining_x ELSE m.time_remaining_o END) - v_elapsed > 0 THEN
    RAISE EXCEPTION 'TIME_NOT_EXPIRED';
  END IF;

  v_winner := CASE WHEN v_expired_side = 'x' THEN 'o' ELSE 'x' END;
  PERFORM public._finish_active_match(p_match_id, v_winner, 'timeout');

  RETURN jsonb_build_object('ok', true, 'winner', v_winner, 'termination_reason', 'timeout', 'match_id', p_match_id);
END;
$$;

-- ─── get_active_match ────────────────────────────────────────────────────────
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
    'baseSeconds', m.base_seconds,
    'incrementSeconds', m.increment_seconds,
    'isUnlimited', m.is_unlimited,
    'moveCount', m.move_count,
    'moves', COALESCE(v_moves, '[]'::jsonb)
  );
END;
$$;
