-- Migration: sync_match_stats_and_username
-- 1. user_stats / profiles.rating were never updated when a match was archived:
--    RLS forbids client writes to user_stats on the assumption a trigger would
--    maintain it, but none existed. trg_on_match_completed now aggregates every
--    inserted public.matches row (client-saved AI/local matches and the
--    server-side _finish_active_match archive alike) for its registered players.
--    trg_match_rating_defaults first fills in the rating_change_* the row is
--    applied with, so match history shows the same delta the rating moved by.
--    Rating only moves for online PvP between two distinct registered players;
--    local, AI and guest-opponent matches count toward stats at 0 rating.
-- 2. matches_insert_authenticated now only accepts rows the caller played in,
--    and never a two-account online match — those are archived exclusively by
--    _finish_active_match (SECURITY DEFINER, owner bypasses RLS). Together with
--    rule 1, no client-inserted row can change anyone's rating.
-- 3. handle_new_user() ignored the username chosen at sign-up
--    (raw_user_meta_data->>'username') and always used the email prefix.
-- 4. get_email_for_credentials() lets clients sign in with a username. It
--    reveals the email only for a correct password (no enumeration) and is
--    throttled per username, since it bypasses Supabase Auth's rate limits.
-- 5. One-time, idempotent backfill of user_stats and profiles.rating from all
--    matches recorded before this trigger existed.

-- ─── Rated matches ───────────────────────────────────────────────────────────
-- Only online PvP between two distinct registered accounts is rated. Local
-- hot-seat (self-play), AI and guest-opponent matches would otherwise let a
-- player farm rating.
CREATE OR REPLACE FUNCTION public._match_is_rated(p_mode text, p_player_x uuid, p_player_o uuid)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT p_mode = 'online'
     AND p_player_x IS NOT NULL
     AND p_player_o IS NOT NULL
     AND p_player_x <> p_player_o
$$;

-- ─── Rating delta ────────────────────────────────────────────────────────────
-- An explicit non-zero rating_change_* on the row wins; otherwise the standard
-- progression applies: +15 win, -10 loss, 0 draw.
CREATE OR REPLACE FUNCTION public._match_rating_delta(p_outcome text, p_stored_delta integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_stored_delta <> 0 THEN p_stored_delta
    WHEN p_outcome = 'win'   THEN 15
    WHEN p_outcome = 'loss'  THEN -10
    ELSE 0
  END
$$;

-- ─── Apply one match outcome to one player ───────────────────────────────────
-- p_outcome: 'win' | 'loss' | 'draw'. p_rating_delta is the row's (already
-- defaulted) rating_change_*. Rating is clamped to a floor of 100.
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

  UPDATE public.profiles
     SET rating = GREATEST(100, rating + COALESCE(p_rating_delta, 0))
   WHERE id = p_user_id;
END;
$$;

-- ─── Trigger: default the rating deltas on the row ───────────────────────────
-- Unrated matches are forced to 0 on both sides, overriding whatever the
-- client sent; rated ones get the standard progression unless explicit.
CREATE OR REPLACE FUNCTION public.handle_match_rating_defaults()
RETURNS trigger
LANGUAGE plpgsql
-- SECURITY DEFINER so client inserts can call the revoked _match_rating_delta.
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.result NOT IN ('x_wins', 'o_wins', 'draw')
     OR NOT public._match_is_rated(NEW.mode, NEW.player_x_id, NEW.player_o_id) THEN
    NEW.rating_change_x := 0;
    NEW.rating_change_o := 0;
    RETURN NEW;
  END IF;
  NEW.rating_change_x := public._match_rating_delta(
    CASE NEW.result WHEN 'x_wins' THEN 'win' WHEN 'o_wins' THEN 'loss' ELSE 'draw' END,
    COALESCE(NEW.rating_change_x, 0));
  NEW.rating_change_o := public._match_rating_delta(
    CASE NEW.result WHEN 'o_wins' THEN 'win' WHEN 'x_wins' THEN 'loss' ELSE 'draw' END,
    COALESCE(NEW.rating_change_o, 0));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_match_rating_defaults ON public.matches;
CREATE TRIGGER trg_match_rating_defaults
  BEFORE INSERT ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.handle_match_rating_defaults();

-- ─── Trigger: aggregate every archived match ─────────────────────────────────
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

DROP TRIGGER IF EXISTS trg_on_match_completed ON public.matches;
CREATE TRIGGER trg_on_match_completed
  AFTER INSERT ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.handle_match_completed();

-- Internal helpers must not be reachable via /rest/v1/rpc (see 20260918000004:
-- this project grants EXECUTE to anon/authenticated by name, not only PUBLIC).
REVOKE EXECUTE ON FUNCTION public._match_is_rated(text, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._match_rating_delta(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._apply_match_to_player(uuid, text, integer, integer, integer, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_match_rating_defaults() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_match_completed() FROM PUBLIC, anon, authenticated;

-- ─── Match insert policy: participants only, never two-account online ───────
DROP POLICY IF EXISTS "matches_insert_authenticated" ON public.matches;
CREATE POLICY "matches_insert_authenticated"
  ON public.matches FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.uid() = player_x_id OR auth.uid() = player_o_id)
    AND NOT (mode = 'online' AND player_x_id IS NOT NULL AND player_o_id IS NOT NULL)
  );

-- ─── handle_new_user: respect the chosen username ────────────────────────────
-- Priority: raw_user_meta_data->>'username', then email prefix, then a
-- generated "Guest_XXXXXX" for anonymous sign-ins. A collision on
-- profiles.username appends a random numeric suffix instead of failing signup.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
-- SECURITY DEFINER so the trigger can write to public.profiles
-- even when the inserting context is the auth schema
SET search_path = public
AS $$
DECLARE
  base_username    text;
  initial_username text;
  is_guest         boolean;
  attempt          int := 0;
BEGIN
  base_username := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'username'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), '')
  );
  is_guest := base_username IS NULL;

  LOOP
    attempt := attempt + 1;

    IF is_guest THEN
      initial_username := 'Guest_' || (
        SELECT string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ceil(random() * 36)::int, 1), '')
        FROM generate_series(1, 6)
      );
    ELSIF attempt = 1 THEN
      initial_username := base_username;
    ELSE
      initial_username := base_username || '_' || lpad((floor(random() * 10000))::int::text, 4, '0');
    END IF;

    BEGIN
      INSERT INTO public.profiles (id, username, display_name)
      VALUES (NEW.id, initial_username, initial_username)
      ON CONFLICT (id) DO NOTHING;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempt >= 10 THEN
        RAISE;
      END IF;
    END;
  END LOOP;

  INSERT INTO public.user_stats (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ─── get_email_for_credentials: username sign-in ─────────────────────────────
-- Called before authentication, so executable by anon. Returns the account
-- email only when p_password is correct, so it cannot be used to harvest
-- emails. Because it checks passwords outside Supabase Auth (and its rate
-- limits), failures are recorded per username: after 5 in 15 minutes the
-- password is not even checked until the window passes.
CREATE TABLE IF NOT EXISTS public.username_login_failures (
  username_key text        NOT NULL,
  failed_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS username_login_failures_key_idx
  ON public.username_login_failures (username_key, failed_at);
-- Internal bookkeeping: RLS on with no policies, and no direct grants.
ALTER TABLE public.username_login_failures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.username_login_failures FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_email_for_credentials(p_username text, p_password text)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_key          text := lower(trim(COALESCE(p_username, '')));
  v_email        text;
  v_encrypted_pw text;
BEGIN
  IF v_key = '' OR COALESCE(p_password, '') = '' THEN
    RETURN NULL;
  END IF;

  DELETE FROM public.username_login_failures
   WHERE username_key = v_key AND failed_at < now() - interval '15 minutes';
  IF (SELECT count(*) FROM public.username_login_failures WHERE username_key = v_key) >= 5 THEN
    RETURN NULL;
  END IF;

  -- Exact-case match is preferred when names differ only by case.
  SELECT u.email, u.encrypted_password
    INTO v_email, v_encrypted_pw
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
   WHERE lower(p.username) = v_key
   ORDER BY (p.username = trim(p_username)) DESC
   LIMIT 1;

  IF v_email IS NOT NULL
     AND COALESCE(v_encrypted_pw, '') <> ''
     AND extensions.crypt(p_password, v_encrypted_pw) = v_encrypted_pw THEN
    DELETE FROM public.username_login_failures WHERE username_key = v_key;
    RETURN v_email;
  END IF;

  INSERT INTO public.username_login_failures (username_key) VALUES (v_key);
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_email_for_credentials(text, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_email_for_credentials(text, text) TO anon, authenticated;

-- ─── Historical backfill (idempotent) ────────────────────────────────────────
-- Recomputes the rating deltas on historical rows under the rated-match rule
-- (a non-zero delta on a rated row is kept, so re-running is a no-op), resets
-- every player's stats and rating, then replays all countable matches in
-- chronological order through the same code path the trigger uses, so the
-- rating floor and streaks come out exactly as if the trigger had always
-- existed. Re-running produces the same result.
DO $$
DECLARE
  m record;
BEGIN
  INSERT INTO public.user_stats (user_id)
  SELECT id FROM public.profiles
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.user_stats SET
    total_matches = 0, wins = 0, losses = 0, draws = 0,
    win_streak = 0, best_win_streak = 0,
    total_moves = 0, average_move_time_ms = 0, last_match_at = NULL;

  UPDATE public.profiles SET rating = 1000;

  UPDATE public.matches SET
    rating_change_x = CASE WHEN public._match_is_rated(mode, player_x_id, player_o_id)
      THEN public._match_rating_delta(
        CASE result WHEN 'x_wins' THEN 'win' WHEN 'o_wins' THEN 'loss' ELSE 'draw' END, rating_change_x)
      ELSE 0 END,
    rating_change_o = CASE WHEN public._match_is_rated(mode, player_x_id, player_o_id)
      THEN public._match_rating_delta(
        CASE result WHEN 'o_wins' THEN 'win' WHEN 'x_wins' THEN 'loss' ELSE 'draw' END, rating_change_o)
      ELSE 0 END
  WHERE result IN ('x_wins', 'o_wins', 'draw');

  FOR m IN
    SELECT * FROM public.matches
    WHERE result IN ('x_wins', 'o_wins', 'draw')
    ORDER BY created_at ASC, id ASC
  LOOP
    IF m.player_x_id IS NOT NULL THEN
      PERFORM public._apply_match_to_player(
        m.player_x_id,
        CASE m.result WHEN 'x_wins' THEN 'win' WHEN 'o_wins' THEN 'loss' ELSE 'draw' END,
        m.rating_change_x, m.total_moves, m.duration_seconds, m.ended_at
      );
    END IF;
    IF m.player_o_id IS NOT NULL AND m.player_o_id IS DISTINCT FROM m.player_x_id THEN
      PERFORM public._apply_match_to_player(
        m.player_o_id,
        CASE m.result WHEN 'o_wins' THEN 'win' WHEN 'x_wins' THEN 'loss' ELSE 'draw' END,
        m.rating_change_o, m.total_moves, m.duration_seconds, m.ended_at
      );
    END IF;
  END LOOP;
END;
$$;
