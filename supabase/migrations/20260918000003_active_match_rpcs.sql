-- Migration: active_match_rpcs
-- The five entry points a client may use to affect an online match. Every
-- state transition happens inside one of these SECURITY DEFINER, plpgsql
-- functions under a single transaction — there is no other way for a client
-- to reach public.active_matches / public.active_match_moves (see
-- 20260918000002_active_matches_rls.sql). Two more functions below
-- (_ttt_line_winner, _finish_active_match) are internal helpers and have
-- their PUBLIC execute privilege explicitly revoked so a client can never
-- call them directly to fabricate a result.
--
-- Error convention: functions signal a rejection with
-- `RAISE EXCEPTION '<CODE>'` where <CODE> is one of INVALID_TURN,
-- STALE_MOVE, MATCH_FINISHED, TIME_EXPIRED, TIME_NOT_EXPIRED,
-- NOT_A_PARTICIPANT or ALREADY_ACTIVE — the raised message text *is* the
-- code, and the TypeScript layer matches on it directly (see
-- apps/*/src/services/supabase.service.ts). A stale/duplicate move is not
-- treated as an error (see submit_online_move) so a network retry can be
-- safely re-sent without surfacing anything to the player.

-- ─── Internal: line-winner over a 9-cell 'x'/'o'/NULL array ──────────────────
-- Same 8 win lines as packages/game-core/src/boardUtils.ts's WIN_LINES,
-- 1-indexed (array position = cell index + 1).
CREATE OR REPLACE FUNCTION public._ttt_line_winner(cells text[])
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT cells[a] FROM (
    VALUES (1,2,3),(4,5,6),(7,8,9),(1,4,7),(2,5,8),(3,6,9),(1,5,9),(3,5,7)
  ) AS lines(a,b,c)
  WHERE cells[a] IS NOT NULL AND cells[a] = cells[b] AND cells[b] = cells[c]
  LIMIT 1
$$;

REVOKE EXECUTE ON FUNCTION public._ttt_line_winner(text[]) FROM PUBLIC;

-- ─── Internal: archive an active match and delete its live row ──────────────
-- Copies the header into public.matches and the ledger into public.match_moves
-- (translating flat sb/cell into the archive's macro/micro row/col columns),
-- reusing the same id so a client that already knows the match id can look up
-- its archived record with no extra round trip. Deleting the active_matches
-- row cascades to active_match_moves.
CREATE OR REPLACE FUNCTION public._finish_active_match(
  p_match_id    uuid,
  p_winner_side text,   -- 'x' | 'o' | 'draw'
  p_termination text    -- 'grid_victory' | 'resignation' | 'timeout'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m        record;
  v_result text;
BEGIN
  SELECT * INTO m FROM public.active_matches WHERE id = p_match_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_FINISHED';
  END IF;

  v_result := CASE p_winner_side
    WHEN 'x' THEN 'x_wins'
    WHEN 'o' THEN 'o_wins'
    ELSE 'draw'
  END;

  INSERT INTO public.matches (
    id, mode, player_x_id, player_o_id, player_x_name, player_o_name,
    result, total_moves, duration_seconds, rating_change_x, rating_change_o,
    started_at, ended_at
  ) VALUES (
    p_match_id, 'online', m.player_x_id, m.player_o_id, m.player_x_name, m.player_o_name,
    v_result, m.move_count,
    GREATEST(0, EXTRACT(EPOCH FROM (now() - m.started_at))::integer),
    0, 0, m.started_at, now()
  );

  INSERT INTO public.match_moves (
    match_id, move_number, player, macro_row, macro_col, micro_row, micro_col, timestamp_ms
  )
  SELECT
    p_match_id, move_number, player,
    sb / 3, sb % 3, cell / 3, cell % 3,
    GREATEST(0, EXTRACT(EPOCH FROM (created_at - m.started_at)) * 1000)::integer
  FROM public.active_match_moves
  WHERE match_id = p_match_id
  ORDER BY move_number;

  -- Cascades to active_match_moves via its FK.
  DELETE FROM public.active_matches WHERE id = p_match_id;

  -- p_termination is intentionally not persisted on public.matches yet — the
  -- archive table has no termination_reason column (out of scope for this
  -- change, see design.md's non-goals); callers get it back in their own RPC
  -- response (resign_online_match / claim_online_timeout / submit_online_move)
  -- for immediate client-side display.

  RETURN p_match_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public._finish_active_match(uuid, text, text) FROM PUBLIC;

-- ─── start_online_match ──────────────────────────────────────────────────────
-- Creates the live row once both sides of a room are authenticated players.
-- Not one of the four RPCs named in the proposal, but required plumbing: no
-- other statement is allowed to insert into active_matches (see the RLS
-- migration), so submit_online_move has nothing to lock without this.
CREATE OR REPLACE FUNCTION public.start_online_match(
  p_match_id             uuid,
  p_opponent_id          uuid,
  p_my_side              text,
  p_my_name              text,
  p_opponent_name        text,
  p_time_control_seconds integer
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
    current_turn, time_remaining_x, time_remaining_o
  ) VALUES (
    p_match_id, v_x_id, v_o_id, v_x_name, v_o_name,
    'x', p_time_control_seconds, p_time_control_seconds
  );

  RETURN jsonb_build_object('ok', true, 'match_id', p_match_id);
END;
$$;

-- ─── submit_online_move ──────────────────────────────────────────────────────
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
  v_new_remaining := GREATEST(0,
    (CASE WHEN v_mover = 'x' THEN m.time_remaining_x ELSE m.time_remaining_o END) - v_elapsed
  );

  IF v_new_remaining = 0 THEN
    RAISE EXCEPTION 'TIME_EXPIRED';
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

-- ─── resign_online_match ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.resign_online_match(p_match_id uuid)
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
    v_winner := 'o';
  ELSIF auth.uid() = m.player_o_id THEN
    v_winner := 'x';
  ELSE
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  PERFORM public._finish_active_match(p_match_id, v_winner, 'resignation');

  RETURN jsonb_build_object('ok', true, 'winner', v_winner, 'termination_reason', 'resignation', 'match_id', p_match_id);
END;
$$;

-- ─── claim_online_timeout ──────────────────────────────────────────────────────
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

-- ─── get_active_match ──────────────────────────────────────────────────────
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
    'moveCount', m.move_count,
    'moves', COALESCE(v_moves, '[]'::jsonb)
  );
END;
$$;

-- ─── Grants ──────────────────────────────────────────────────────────────────
-- Guests have no auth.uid() and no profiles row, so restricting these to
-- `authenticated` (not `anon`) is defense in depth on top of the NULL/FK
-- checks each function already does.
REVOKE EXECUTE ON FUNCTION public.start_online_match(uuid, uuid, text, text, text, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.submit_online_move(uuid, integer, integer, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.resign_online_match(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.claim_online_timeout(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_active_match() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.start_online_match(uuid, uuid, text, text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_online_move(uuid, integer, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resign_online_match(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_online_timeout(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_match() TO authenticated;
