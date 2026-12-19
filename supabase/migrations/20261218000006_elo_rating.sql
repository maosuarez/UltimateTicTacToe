-- Migration: elo_rating
-- Rated online matches change ratings with the Elo formula (K = 32) instead of
-- the old fixed +15 / -10. The change is computed once, in the BEFORE INSERT
-- trigger, from the two ratings at that moment, so the values stored in
-- matches.rating_change_x/_o are exactly what the AFTER trigger applies.
-- A rating change supplied by a client is ignored.
--
-- Past matches and ratings are not recalculated. To roll back, restore
-- _match_rating_delta(text, integer) and handle_match_rating_defaults() from
-- 20260923044217; matches already played keep their stored changes.

-- The fixed-progression helper is replaced by the Elo one (different arguments).
DROP FUNCTION IF EXISTS public._match_rating_delta(text, integer);

-- Rating change for one player. p_outcome: 'win' | 'loss' | 'draw'.
-- numeric keeps the rounding deterministic (halves away from zero).
CREATE OR REPLACE FUNCTION public._match_rating_delta(p_own integer, p_opponent integer, p_outcome text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT round(
    32 * (
      CASE p_outcome WHEN 'win' THEN 1 WHEN 'draw' THEN 0.5 ELSE 0 END
      - 1 / (1 + power(10::numeric, (p_opponent - p_own)::numeric / 400))
    )
  )::integer
$$;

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
  -- Whatever the client sent is discarded; unrated matches stay at zero.
  NEW.rating_change_x := 0;
  NEW.rating_change_o := 0;

  IF NEW.result NOT IN ('x_wins', 'o_wins', 'draw')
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

-- Same as 20261218000003 except the floor: a rating below 100 stays where it
-- is instead of being raised to 100, so it matches the change stored above.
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
     SET rating = GREATEST(LEAST(rating, 100), rating + COALESCE(p_rating_delta, 0))
   WHERE id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public._apply_match_to_player(uuid, text, integer, integer, integer, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._match_rating_delta(integer, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_match_rating_defaults() FROM PUBLIC, anon, authenticated;
