-- Migration: rated_private_rooms
-- Whether an online match is rated is chosen when it starts and stored with it
-- (is_rated), so it survives reloads and decides the outcome however the match
-- ends. The default (true) keeps today's behaviour for older clients and for
-- matches already stored. A match with a guest (anonymous user) on either side is
-- stored as not rated by start_online_match itself. A casual match still counts in history and in the
-- win/loss statistics; only the rating change stays at zero.
--
-- Apply before releasing the clients. To roll back, restore the functions of
-- 20261218000004 (start_online_match, get_active_match), 20260918000003
-- (_finish_active_match) and 20261218000006 (handle_match_rating_defaults) and
-- leave the columns in place; matches played meanwhile keep their stored value.

-- No client policy or column grant writes to active_matches (see
-- 20260918000002), so is_rated cannot be changed after the start.
ALTER TABLE public.active_matches ADD COLUMN IF NOT EXISTS is_rated boolean NOT NULL DEFAULT true;
ALTER TABLE public.matches        ADD COLUMN IF NOT EXISTS is_rated boolean NOT NULL DEFAULT true;

-- ─── Rating trigger: a casual match is never rated ───────────────────────────
CREATE OR REPLACE FUNCTION public.handle_match_rating_defaults()
RETURNS trigger
LANGUAGE plpgsql
-- SECURITY DEFINER so client inserts can lock and read profiles.
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_first   uuid;
  v_second  uuid;
  v_rx      integer;
  v_ro      integer;
  v_dx      integer;
  v_new_x   integer;
  v_new_o   integer;
BEGIN
  -- Whatever the client sent is discarded; unrated and casual matches stay at zero.
  NEW.rating_change_x := 0;
  NEW.rating_change_o := 0;

  IF NEW.result NOT IN ('x_wins', 'o_wins', 'draw')
     OR NOT NEW.is_rated
     OR NOT public._match_is_rated(NEW.mode, NEW.player_x_id, NEW.player_o_id) THEN
    RETURN NEW;
  END IF;

  -- Lock both profiles, always in id order, so matches ending together cannot
  -- deadlock and the second one reads the rating the first one left.
  v_first  := LEAST(NEW.player_x_id, NEW.player_o_id);
  v_second := GREATEST(NEW.player_x_id, NEW.player_o_id);
  PERFORM 1 FROM public.profiles WHERE id = v_first FOR UPDATE;
  PERFORM 1 FROM public.profiles WHERE id = v_second FOR UPDATE;

  SELECT rating INTO v_rx FROM public.profiles WHERE id = NEW.player_x_id;
  SELECT rating INTO v_ro FROM public.profiles WHERE id = NEW.player_o_id;
  -- A player whose rating cannot be read makes the match unverifiable: unrated.
  IF v_rx IS NULL OR v_ro IS NULL THEN
    RETURN NEW;
  END IF;

  -- Round once: Player O gets the exact opposite of Player X.
  v_dx := public._match_rating_delta(
    v_rx, v_ro, CASE NEW.result WHEN 'x_wins' THEN 'win' WHEN 'o_wins' THEN 'loss' ELSE 'draw' END);

  -- Store the change really applied, after the floor of 100. Someone already
  -- under the floor is never moved up by a loss.
  v_new_x := GREATEST(v_rx + v_dx, LEAST(v_rx, 100));
  v_new_o := GREATEST(v_ro - v_dx, LEAST(v_ro, 100));
  NEW.rating_change_x := v_new_x - v_rx;
  NEW.rating_change_o := v_new_o - v_ro;
  RETURN NEW;
END;
$$;

-- ─── _finish_active_match: copy the stored value to the archive ──────────────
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
    started_at, ended_at, is_rated
  ) VALUES (
    p_match_id, 'online', m.player_x_id, m.player_o_id, m.player_x_name, m.player_o_name,
    v_result, m.move_count,
    GREATEST(0, EXTRACT(EPOCH FROM (now() - m.started_at))::integer),
    0, 0, m.started_at, now(), m.is_rated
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

REVOKE EXECUTE ON FUNCTION public._finish_active_match(uuid, text, text) FROM PUBLIC, anon, authenticated;

-- ─── start_online_match ──────────────────────────────────────────────────────
-- Replaced, not overloaded: with both signatures, calls by named parameters
-- that omit the new one would be ambiguous.
DROP FUNCTION IF EXISTS public.start_online_match(uuid, uuid, text, text, text, integer, integer, boolean);

CREATE OR REPLACE FUNCTION public.start_online_match(
  p_match_id             uuid,
  p_opponent_id          uuid,
  p_my_side              text,
  p_my_name              text,
  p_opponent_name        text,
  p_time_control_seconds integer,
  p_increment_seconds    integer DEFAULT 0,
  p_unlimited            boolean DEFAULT false,
  p_is_rated             boolean DEFAULT true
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
  -- A guest (anonymous session) has an id and a profile but no account: such a
  -- match is never rated, whatever the host chose. Read once, at the start, so
  -- linking an account later does not change it.
  v_rated boolean := COALESCE(p_is_rated, true) AND NOT EXISTS (
    SELECT 1 FROM auth.users WHERE id IN (auth.uid(), p_opponent_id) AND COALESCE(is_anonymous, false)
  );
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
    base_seconds, increment_seconds, is_unlimited, is_rated
  ) VALUES (
    p_match_id, v_x_id, v_o_id, v_x_name, v_o_name,
    'x', p_time_control_seconds, p_time_control_seconds,
    CASE WHEN v_unlimited THEN NULL ELSE p_time_control_seconds END,
    CASE WHEN v_unlimited THEN 0 ELSE COALESCE(p_increment_seconds, 0) END,
    v_unlimited,
    v_rated
  );

  RETURN jsonb_build_object('ok', true, 'match_id', p_match_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.start_online_match(uuid, uuid, text, text, text, integer, integer, boolean, boolean) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.start_online_match(uuid, uuid, text, text, text, integer, integer, boolean, boolean) TO authenticated;

-- ─── get_active_match: returns the stored value so a resume shows it ─────────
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
    'isRated', m.is_rated,
    'moveCount', m.move_count,
    'moves', COALESCE(v_moves, '[]'::jsonb)
  );
END;
$$;
