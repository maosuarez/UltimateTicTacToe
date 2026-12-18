-- Migration: exclude_local_matches_from_stats
-- Local hot-seat matches (mode = 'local') no longer change user_stats: one
-- person plays both sides, so anyone could raise their wins and streak alone.
-- The filter lives in the trigger because three clients insert matches and old
-- desktop versions stay in use. They never changed profiles.rating, which this
-- migration leaves alone.
--
-- Existing user_stats are rebuilt without local matches. Re-running gives the
-- same result. Take a copy of user_stats before applying: to roll back, restore
-- it together with the functions of 20260923044217.

-- ─── Statistics without rating ───────────────────────────────────────────────
-- Split out of _apply_match_to_player so the rebuild below replays matches
-- through the same code as the trigger, without writing to profiles.
CREATE OR REPLACE FUNCTION public._apply_match_to_stats(
  p_user_id          uuid,
  p_outcome          text,
  p_total_moves      integer,
  p_duration_seconds integer,
  p_ended_at         timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_moves    integer := GREATEST(0, COALESCE(p_total_moves, 0));
  v_time_ms  bigint  := GREATEST(0, COALESCE(p_duration_seconds, 0))::bigint * 1000;
BEGIN
  INSERT INTO public.user_stats AS s (
    user_id, total_matches, wins, losses, draws, win_streak, best_win_streak,
    total_moves, average_move_time_ms, last_match_at
  ) VALUES (
    p_user_id,
    1,
    (p_outcome = 'win')::int,
    (p_outcome = 'loss')::int,
    (p_outcome = 'draw')::int,
    (p_outcome = 'win')::int,
    (p_outcome = 'win')::int,
    v_moves,
    CASE WHEN v_moves > 0 THEN (v_time_ms / v_moves)::int ELSE 0 END,
    p_ended_at
  )
  ON CONFLICT (user_id) DO UPDATE SET
    total_matches   = s.total_matches + 1,
    wins            = s.wins   + (p_outcome = 'win')::int,
    losses          = s.losses + (p_outcome = 'loss')::int,
    draws           = s.draws  + (p_outcome = 'draw')::int,
    -- Win extends the streak, loss resets it, draw leaves it unchanged.
    win_streak      = CASE p_outcome
                        WHEN 'win'  THEN s.win_streak + 1
                        WHEN 'loss' THEN 0
                        ELSE s.win_streak
                      END,
    best_win_streak = CASE WHEN p_outcome = 'win'
                        THEN GREATEST(s.best_win_streak, s.win_streak + 1)
                        ELSE s.best_win_streak
                      END,
    total_moves     = s.total_moves + v_moves,
    -- Rolling average = total elapsed time / total moves across all matches.
    average_move_time_ms = CASE
                        WHEN s.total_moves + v_moves > 0 THEN
                          ((s.average_move_time_ms::bigint * s.total_moves + v_time_ms)
                            / (s.total_moves + v_moves))::int
                        ELSE 0
                      END,
    last_match_at   = GREATEST(COALESCE(s.last_match_at, p_ended_at), p_ended_at);
END;
$$;

CREATE OR REPLACE FUNCTION public._apply_match_to_player(
  p_user_id          uuid,
  p_outcome          text,
  p_rating_delta     integer,
  p_total_moves      integer,
  p_duration_seconds integer,
  p_ended_at         timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public._apply_match_to_stats(p_user_id, p_outcome, p_total_moves, p_duration_seconds, p_ended_at);

  UPDATE public.profiles
     SET rating = GREATEST(100, rating + COALESCE(p_rating_delta, 0))
   WHERE id = p_user_id;
END;
$$;

-- ─── Trigger: skip local matches ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_match_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_x_outcome text;
  v_o_outcome text;
BEGIN
  -- 'abandoned' has no winner to attribute; it is not counted.
  IF NEW.result NOT IN ('x_wins', 'o_wins', 'draw') THEN
    RETURN NEW;
  END IF;

  -- One person plays both sides of a local hot-seat match: it is kept for
  -- history and replays, but says nothing about the player.
  IF NEW.mode = 'local' THEN
    RETURN NEW;
  END IF;

  v_x_outcome := CASE NEW.result WHEN 'x_wins' THEN 'win' WHEN 'o_wins' THEN 'loss' ELSE 'draw' END;
  v_o_outcome := CASE NEW.result WHEN 'o_wins' THEN 'win' WHEN 'x_wins' THEN 'loss' ELSE 'draw' END;

  IF NEW.player_x_id IS NOT NULL THEN
    PERFORM public._apply_match_to_player(
      NEW.player_x_id, v_x_outcome, NEW.rating_change_x,
      NEW.total_moves, NEW.duration_seconds, NEW.ended_at
    );
  END IF;

  -- A single account on both sides would count as a win and a loss at once.
  IF NEW.player_o_id IS NOT NULL AND NEW.player_o_id IS DISTINCT FROM NEW.player_x_id THEN
    PERFORM public._apply_match_to_player(
      NEW.player_o_id, v_o_outcome, NEW.rating_change_o,
      NEW.total_moves, NEW.duration_seconds, NEW.ended_at
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public._apply_match_to_stats(uuid, text, integer, integer, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._apply_match_to_player(uuid, text, integer, integer, integer, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_match_completed() FROM PUBLIC, anon, authenticated;

-- ─── Rebuild (idempotent) ────────────────────────────────────────────────────
DO $$
DECLARE
  m record;
BEGIN
  -- Blocks writes, not reads: a match finishing now waits and is counted once,
  -- by the trigger.
  LOCK TABLE public.matches, public.user_stats IN SHARE ROW EXCLUSIVE MODE;

  UPDATE public.user_stats SET
    total_matches = 0, wins = 0, losses = 0, draws = 0,
    win_streak = 0, best_win_streak = 0,
    total_moves = 0, average_move_time_ms = 0, last_match_at = NULL;

  FOR m IN
    SELECT * FROM public.matches
    WHERE mode <> 'local' AND result IN ('x_wins', 'o_wins', 'draw')
    ORDER BY ended_at, created_at, id
  LOOP
    IF m.player_x_id IS NOT NULL THEN
      PERFORM public._apply_match_to_stats(
        m.player_x_id,
        CASE m.result WHEN 'x_wins' THEN 'win' WHEN 'o_wins' THEN 'loss' ELSE 'draw' END,
        m.total_moves, m.duration_seconds, m.ended_at
      );
    END IF;
    IF m.player_o_id IS NOT NULL AND m.player_o_id IS DISTINCT FROM m.player_x_id THEN
      PERFORM public._apply_match_to_stats(
        m.player_o_id,
        CASE m.result WHEN 'o_wins' THEN 'win' WHEN 'x_wins' THEN 'loss' ELSE 'draw' END,
        m.total_moves, m.duration_seconds, m.ended_at
      );
    END IF;
  END LOOP;
END;
$$;
