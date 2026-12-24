-- Migration: one_live_match
-- A player is in one online match at a time, on whichever device. The apps now
-- refuse a second one instead of playing it unrecorded, so a match that both
-- players left must not hold them for ever, and a public room must not be
-- listed by somebody who is already playing.
--
-- Works with older clients. To roll back, drop the trigger on rooms and restore
-- start_online_match (20261218000007) and get_active_match (20261219000001).

-- ─── Matches nobody will finish ──────────────────────────────────────────────
-- The player to move loses: on time, or after a day without moving when there is
-- no clock. The apps claim a timeout the moment it happens and show it; the extra
-- half minute leaves that to them while anybody is still there.
CREATE FUNCTION public._settle_dead_matches(p_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m public.active_matches;
BEGIN
  FOR m IN
    SELECT * FROM public.active_matches a
    WHERE p_user_id IN (a.player_x_id, a.player_o_id)
      AND now() > a.last_turn_started_at + CASE
        WHEN a.is_unlimited THEN interval '24 hours'
        ELSE make_interval(secs => 30 + CASE a.current_turn WHEN 'x' THEN a.time_remaining_x ELSE a.time_remaining_o END)
      END
    FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM public._finish_active_match(m.id, CASE m.current_turn WHEN 'x' THEN 'o' ELSE 'x' END, 'timeout');
  END LOOP;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._settle_dead_matches(uuid) FROM PUBLIC, anon, authenticated;

-- ─── start_online_match: settles first, then takes both players off the list ──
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
  -- One at a time per player, or two starts at once would both find no match.
  PERFORM pg_advisory_xact_lock(hashtextextended(u::text, 0))
  FROM (SELECT unnest(ARRAY[v_caller, p_opponent_id]) AS u ORDER BY 1) AS both_players;
  PERFORM public._settle_dead_matches(v_caller);
  PERFORM public._settle_dead_matches(p_opponent_id);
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

  -- Neither of them is looking for a rival any more, on this device or another.
  DELETE FROM public.rooms WHERE host_id IN (v_x_id, v_o_id) AND status = 'waiting';

  RETURN jsonb_build_object('ok', true, 'match_id', p_match_id);
END;
$$;

-- ─── get_active_match: never offers a match that is already lost ─────────────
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
  PERFORM public._settle_dead_matches(auth.uid());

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

-- ─── Rooms ───────────────────────────────────────────────────────────────────
CREATE FUNCTION public.refuse_room_while_playing()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.host_id IS NOT NULL THEN
    PERFORM public._settle_dead_matches(NEW.host_id);
    IF EXISTS (SELECT 1 FROM public.active_matches WHERE NEW.host_id IN (player_x_id, player_o_id)) THEN
      RAISE EXCEPTION 'ALREADY_ACTIVE';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.refuse_room_while_playing() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_rooms_refuse_while_playing
  BEFORE INSERT ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.refuse_room_while_playing();
