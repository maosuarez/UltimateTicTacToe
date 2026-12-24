-- Migration: server_hardening
-- Closes what a modified client could do with nothing but the public key and an
-- account. See docs/auditoria-2026-12-24.md for each finding.
--
-- Works with the clients already released. Function bodies start from the versions
-- live on 2026-12-24.

-- ─── Table privileges ────────────────────────────────────────────────────────
-- Everybody could write every column RLS let through, `profiles.rating` among them.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON
  public.achievements, public.active_match_moves, public.active_matches, public.friendships,
  public.match_moves, public.matches, public.profiles, public.rooms, public.user_achievements, public.user_stats
FROM anon, authenticated;
GRANT UPDATE (username, display_name, avatar_url, bio, country_code) ON public.profiles TO authenticated;
GRANT INSERT ON public.matches, public.match_moves TO authenticated;
GRANT INSERT, DELETE, UPDATE (status) ON public.friendships TO authenticated;
GRANT INSERT, DELETE, UPDATE (status) ON public.rooms TO authenticated;

-- ─── Profiles ────────────────────────────────────────────────────────────────
-- Only the sign-up trigger creates profiles.
DROP POLICY "profiles_insert_trigger" ON public.profiles;
-- The rules of the sign-up form (utils/username.ts), which the API skipped.
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_username_format CHECK (username ~ '^[A-Za-z][A-Za-z0-9_]{2,19}$'),
  ADD CONSTRAINT profiles_bio_length CHECK (char_length(bio) <= 500);
-- "Ana" and "ana" are the same player to everybody who reads them, and to username sign-in.
CREATE UNIQUE INDEX profiles_username_lower_key ON public.profiles (lower(username));

-- ─── Rooms: they belong to their host ────────────────────────────────────────
DROP POLICY "rooms_insert" ON public.rooms;
DROP POLICY "rooms_update" ON public.rooms;
DROP POLICY "rooms_delete" ON public.rooms;
DROP POLICY "rooms_select_all" ON public.rooms;
CREATE POLICY "rooms_select_public" ON public.rooms FOR SELECT
  USING (is_public OR host_id = (SELECT auth.uid()));
CREATE POLICY "rooms_insert_own" ON public.rooms FOR INSERT TO authenticated
  WITH CHECK (host_id = (SELECT auth.uid()));
CREATE POLICY "rooms_update_own" ON public.rooms FOR UPDATE TO authenticated
  USING (host_id = (SELECT auth.uid())) WITH CHECK (host_id = (SELECT auth.uid()));
CREATE POLICY "rooms_delete_own" ON public.rooms FOR DELETE TO authenticated
  USING (host_id = (SELECT auth.uid()));

-- The list shows who the host is, not who they say they are.
CREATE FUNCTION public.set_room_host_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT username, rating INTO NEW.host_name, NEW.host_elo FROM public.profiles WHERE id = NEW.host_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_rooms_host_identity
  BEFORE INSERT ON public.rooms
  FOR EACH ROW WHEN (NEW.host_id IS NOT NULL) EXECUTE FUNCTION public.set_room_host_identity();

-- ─── Matches a client stores (against the computer, or on one device) ────────
-- Naming somebody else as the rival gave them a defeat in their statistics.
DROP POLICY "matches_insert_authenticated" ON public.matches;
CREATE POLICY "matches_insert_own" ON public.matches FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IN (player_x_id, player_o_id)
    AND COALESCE(player_x_id = (SELECT auth.uid()), true)
    AND COALESCE(player_o_id = (SELECT auth.uid()), true)
    AND NOT (mode = 'online' AND player_x_id IS NOT NULL AND player_o_id IS NOT NULL)
  );

-- ─── Friendships: one per pair, whoever asked ────────────────────────────────
CREATE UNIQUE INDEX friendships_pair_key ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));

-- ─── Presence of the players, as the server knows it ─────────────────────────
ALTER TABLE public.active_matches ADD COLUMN seen_x_at timestamptz, ADD COLUMN seen_o_at timestamptz;

-- Called every few seconds by the app that plays the match.
CREATE FUNCTION public.touch_online_match(p_match_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.active_matches SET
    seen_x_at = CASE WHEN player_x_id = auth.uid() THEN now() ELSE seen_x_at END,
    seen_o_at = CASE WHEN player_o_id = auth.uid() THEN now() ELSE seen_o_at END
  WHERE id = p_match_id AND auth.uid() IN (player_x_id, player_o_id);
$$;
REVOKE EXECUTE ON FUNCTION public.touch_online_match(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.touch_online_match(uuid) TO authenticated;

-- ─── A match counts once both have played ────────────────────────────────────
CREATE OR REPLACE FUNCTION public._finish_active_match(p_match_id uuid, p_winner_side text, p_termination text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  m        record;
  v_result text;
BEGIN
  SELECT * INTO m FROM public.active_matches WHERE id = p_match_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_FINISHED';
  END IF;

  -- Turns alternate, so with fewer than two moves one of the players never took
  -- part, and may not even know about the match. It leaves no trace.
  IF m.move_count < 2 THEN
    DELETE FROM public.active_matches WHERE id = p_match_id;
    RETURN p_match_id;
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
$function$;

CREATE OR REPLACE FUNCTION public._settle_dead_matches(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  m public.active_matches;
BEGIN
  FOR m IN
    SELECT * FROM public.active_matches a
    WHERE p_user_id IN (a.player_x_id, a.player_o_id)
      AND (
        now() > a.last_turn_started_at + CASE
          WHEN a.is_unlimited THEN interval '24 hours'
          ELSE make_interval(secs => 30 + CASE a.current_turn WHEN 'x' THEN a.time_remaining_x ELSE a.time_remaining_o END)
        END
        -- Started by somebody whose rival never showed up: it must not keep them busy.
        OR (a.move_count < 2 AND (a.seen_x_at IS NULL OR a.seen_o_at IS NULL) AND a.started_at < now() - interval '2 minutes')
      )
    FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM public._finish_active_match(m.id, CASE m.current_turn WHEN 'x' THEN 'o' ELSE 'x' END, 'timeout');
  END LOOP;
END;
$function$;

-- ─── Abandonment has to be true ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.claim_online_abandonment(p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  m        record;
  v_winner text;
  v_seen   timestamptz;
  v_absent boolean;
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

  -- The claimer's word is not enough. An app that says it is there (see
  -- touch_online_match) is absent once it goes quiet. An older version never says
  -- so: it counts as absent only while it owes a move.
  v_seen := CASE v_winner WHEN 'x' THEN m.seen_o_at ELSE m.seen_x_at END;
  v_absent := CASE
    WHEN v_seen IS NOT NULL THEN v_seen < now() - interval '25 seconds'
    ELSE m.current_turn <> v_winner AND m.last_turn_started_at < now() - interval '30 seconds'
  END;
  IF NOT v_absent THEN
    RAISE EXCEPTION 'OPPONENT_PRESENT';
  END IF;

  PERFORM public._finish_active_match(p_match_id, v_winner, 'abandonment');

  RETURN jsonb_build_object('ok', true, 'winner', v_winner, 'termination_reason', 'abandonment', 'match_id', p_match_id);
END;
$function$;

-- ─── start_online_match: checked clock, id and names ─────────────────────────
CREATE OR REPLACE FUNCTION public.start_online_match(p_match_id uuid, p_opponent_id uuid, p_my_side text, p_my_name text, p_opponent_name text, p_time_control_seconds integer, p_increment_seconds integer DEFAULT 0, p_unlimited boolean DEFAULT false, p_is_rated boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  -- The range the apps offer. A clock of a second would win by itself.
  IF NOT v_unlimited AND (p_time_control_seconds IS NULL OR p_time_control_seconds NOT BETWEEN 60 AND 3600) THEN
    RAISE EXCEPTION 'INVALID_TIME_CONTROL';
  END IF;
  -- An id already in the archive could never be stored at the end.
  IF p_match_id IS NULL OR EXISTS (SELECT 1 FROM public.matches WHERE id = p_match_id) THEN
    RAISE EXCEPTION 'INVALID_MATCH';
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
  ELSE
    v_o_id := v_caller; v_x_id := p_opponent_id;
  END IF;
  -- The names stay in both histories, so they come from the accounts.
  SELECT username INTO v_x_name FROM public.profiles WHERE id = v_x_id;
  SELECT username INTO v_o_name FROM public.profiles WHERE id = v_o_id;
  IF v_x_name IS NULL OR v_o_name IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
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
$function$;

-- ─── submit_online_move: the forced board ────────────────────────────────────
CREATE FUNCTION public._sub_board_decided(p_match_id uuid, p_sb integer)
RETURNS boolean LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT count(player) = 9 OR public._ttt_line_winner(array_agg(player ORDER BY c)) IS NOT NULL
  FROM generate_series(0, 8) c
  LEFT JOIN public.active_match_moves mv ON mv.match_id = p_match_id AND mv.sb = p_sb AND mv.cell = c;
$$;

CREATE OR REPLACE FUNCTION public.submit_online_move(p_match_id uuid, p_move_number integer, p_sb integer, p_cell integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  v_target        integer;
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

  -- The rule of the game: play in the board the rival's last move points to,
  -- unless it is decided, and never in a decided one.
  SELECT cell INTO v_target FROM public.active_match_moves WHERE match_id = p_match_id AND move_number = m.move_count;
  IF public._sub_board_decided(p_match_id, p_sb)
     OR (v_target IS NOT NULL AND v_target <> p_sb AND NOT public._sub_board_decided(p_match_id, v_target)) THEN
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
$function$;

-- ─── Username sign-in: parallel guesses ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_email_for_credentials(p_username text, p_password text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
DECLARE
  v_key          text := lower(trim(COALESCE(p_username, '')));
  v_email        text;
  v_encrypted_pw text;
BEGIN
  IF v_key = '' OR COALESCE(p_password, '') = '' THEN
    RETURN NULL;
  END IF;

  -- One attempt at a time per name: together they would all pass the count below.
  PERFORM pg_advisory_xact_lock(hashtextextended('username_login:' || v_key, 0));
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
$function$;

-- ─── Functions nobody calls through the API ──────────────────────────────────
REVOKE EXECUTE ON FUNCTION
  public._sub_board_decided(uuid, integer), public.set_room_host_identity(),
  public.set_friendships_updated_at(), public.set_profile_is_guest(), public.set_rooms_updated_at(),
  public.set_updated_at(), public.sync_profile_display_name(), public.sync_profile_is_guest()
FROM PUBLIC, anon, authenticated;

-- ─── RLS: read the caller once per query, not once per row ───────────────────
ALTER POLICY "profiles_update_own" ON public.profiles USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);
ALTER POLICY "user_achievements_select_own" ON public.user_achievements USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "friendships_select_own" ON public.friendships USING ((SELECT auth.uid()) IN (requester_id, addressee_id));
ALTER POLICY "friendships_delete_own" ON public.friendships USING ((SELECT auth.uid()) IN (requester_id, addressee_id));
ALTER POLICY "friendships_insert_own" ON public.friendships WITH CHECK ((SELECT auth.uid()) = requester_id AND status = 'pending');
ALTER POLICY "friendships_update_addressee" ON public.friendships USING ((SELECT auth.uid()) = addressee_id) WITH CHECK ((SELECT auth.uid()) = addressee_id);
ALTER POLICY "active_matches_select_participant" ON public.active_matches USING ((SELECT auth.uid()) IN (player_x_id, player_o_id));
