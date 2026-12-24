-- server_achievements.test.sql — standalone test for 20261224051211_server_achievements.sql. Builds a minimal stub of the
-- schema in a scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name uttt-test -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-test psql -U postgres -f /s/tests/server_achievements.test.sql; docker rm -f uttt-test
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
CREATE SCHEMA auth; CREATE SCHEMA extensions;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, encrypted_password text, raw_user_meta_data jsonb, is_anonymous boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE TABLE public.profiles (id uuid PRIMARY KEY, username text, display_name text, rating integer NOT NULL DEFAULT 1000, country_code char(2));
\i /s/migrations/20260520000002_create_user_stats.sql
\i /s/migrations/20260520000003_create_matches.sql
\i /s/migrations/20260520000004_create_match_moves.sql
\i /s/migrations/20260525000001_create_rooms.sql
\i /s/migrations/20260525000002_achievements.sql
\i /s/migrations/20260919000003_rooms_host_id.sql
\i /s/migrations/20260918000001_create_active_matches.sql
\i /s/migrations/20260918000002_active_matches_rls.sql
\i /s/migrations/20260918000003_active_match_rpcs.sql
\i /s/migrations/20260918000004_active_match_rpcs_lockdown_internal_fns.sql
\i /s/migrations/20260918000005_active_match_rpcs_revoke_anon.sql
\i /s/migrations/20260919000002_claim_online_abandonment.sql
\i /s/migrations/20260923044217_sync_match_stats_and_username.sql
\i /s/migrations/20261218000003_exclude_local_matches_from_stats.sql
\i /s/migrations/20261218000004_online_time_controls.sql
\i /s/migrations/20261218000006_elo_rating.sql
\i /s/migrations/20261218000007_rated_private_rooms.sql
\i /s/migrations/20261219000001_active_match_elapsed.sql

CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
\i /s/migrations/20261221000001_ephemeral_guests.sql

CREATE FUNCTION pg_temp.id(n text) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-0000-0000-0000000000' || lpad(n, 2, '0'))::uuid $$;

INSERT INTO auth.users (id, is_anonymous) SELECT pg_temp.id(n), n = 'ff' FROM unnest(ARRAY['a','b','c','d','e','f','ff']) n;
INSERT INTO public.profiles (id, username, display_name) SELECT id, right(id::text, 2), 'n' FROM auth.users;

-- Stores a match the way the apps do: first the match, then its moves, written "board cell" (0-8), X first.
CREATE FUNCTION pg_temp.play(p_mode text, x text, o text, p_result text, moves text DEFAULT '', at timestamptz DEFAULT now(), o_name text DEFAULT 'O', n integer DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid; mv text[] := string_to_array(nullif(moves, ''), ' ');
BEGIN
  INSERT INTO public.matches (mode, player_x_id, player_o_id, player_x_name, player_o_name, result, total_moves, duration_seconds, started_at, ended_at)
  VALUES (p_mode, pg_temp.id(x), pg_temp.id(o), 'X', o_name, p_result, COALESCE(n, cardinality(mv), 40), 60, at, at) RETURNING id INTO v;
  INSERT INTO public.match_moves (match_id, move_number, player, macro_row, macro_col, micro_row, micro_col, timestamp_ms)
  SELECT v, i, CASE i % 2 WHEN 1 THEN 'x' ELSE 'o' END, left(s, 1)::int / 3, left(s, 1)::int % 3, right(s, 1)::int / 3, right(s, 1)::int % 3, i
  FROM unnest(mv) WITH ORDINALITY t(s, i);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.has(n text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(string_agg(achievement_id, ',' ORDER BY achievement_id), '') FROM public.user_achievements WHERE user_id = pg_temp.id(n) $$;

-- X takes boards 0, 1 and 2 with three marks each, O none: 17 moves.
\set quick '\'00 30 01 31 02 40 10 41 11 50 12 51 20 60 21 61 22\''
-- Played before the migration: the backfill gives it its own date.
SELECT pg_temp.play('ai', 'a', NULL, 'x_wins', :quick, '2026-01-05 12:00+00', 'Strategist (Difícil)');
SELECT pg_temp.play('local', 'b', NULL, 'x_wins', :quick, '2026-01-05 12:00+00');
\i /s/migrations/20261224051211_server_achievements.sql
DO $$ BEGIN
  ASSERT pg_temp.has('a') = 'first_blood,precision,showtime,speedster,terminator', pg_temp.has('a');
  ASSERT (SELECT bool_and(unlocked_at = '2026-01-05 12:00+00') FROM public.user_achievements), 'dated by the match';
  ASSERT pg_temp.has('b') = '', 'a local game says nothing about a player';
END $$;

-- Winning by resignation is a win, but not a quick or clean one.
SELECT pg_temp.play('online', 'b', 'c', 'x_wins', '00 30 01');
DO $$ BEGIN
  ASSERT pg_temp.has('b') = 'first_blood', pg_temp.has('b');
  ASSERT pg_temp.has('c') = '', 'nor losing that way a good loss';
END $$;

-- Five losses on the board, and the fifth win in a row for the rival; a draw in the middle does not break it.
SELECT pg_temp.play('online', 'd', 'c', CASE i WHEN 3 THEN 'draw' ELSE 'x_wins' END, CASE i WHEN 3 THEN '' ELSE :quick END, now() + i * interval '1 minute') FROM generate_series(1, 5) i;
DO $$ BEGIN
  ASSERT pg_temp.has('d') NOT LIKE '%on_fire%' AND pg_temp.has('c') = '', 'four are not enough';
END $$;
SELECT pg_temp.play('online', 'd', 'c', 'x_wins', :quick, now() + interval '6 minutes');
DO $$ BEGIN
  ASSERT pg_temp.has('d') = 'first_blood,on_fire,precision,showtime,speedster', pg_temp.has('d');
  ASSERT pg_temp.has('c') = 'good_loser', pg_temp.has('c');
END $$;
-- A loss starts the count again: 5 more wins are not 10 in a row.
SELECT pg_temp.play('online', 'e', 'd', 'x_wins', '', now() + interval '7 minutes');
SELECT pg_temp.play('ai', 'd', NULL, 'x_wins', '', now() + (7 + i) * interval '1 minute') FROM generate_series(1, 9) i;
DO $$ BEGIN ASSERT pg_temp.has('d') NOT LIKE '%undefeated%', 'nine since the loss'; END $$;
SELECT pg_temp.play('ai', 'd', NULL, 'x_wins', '', now() + interval '17 minutes');
DO $$ BEGIN ASSERT pg_temp.has('d') LIKE '%undefeated%', 'ten since the loss'; END $$;

-- Blocks: O stops X in board 0, once however many times it does so there.
SELECT pg_temp.play('ai', NULL, 'f', 'draw', '00 80 01 02 40 81 08 04', now() + interval '1 hour');
DO $$ BEGIN
  ASSERT (SELECT blocked_boards FROM public.match_player_facts WHERE user_id = pg_temp.id('f')) = 1, 'one board';
END $$;
SELECT pg_temp.play('ai', NULL, 'f', 'draw', '00 80 01 02', now() + (60 + i) * interval '1 minute') FROM generate_series(1, 18) i;
DO $$ BEGIN ASSERT pg_temp.has('f') NOT LIKE '%defender%', 'nineteen'; END $$;
SELECT pg_temp.play('ai', NULL, 'f', 'draw', '00 80 01 02', now() + interval '80 minutes');
DO $$ BEGIN ASSERT pg_temp.has('f') LIKE '%defender%', 'twenty'; END $$;

-- The hour is the player's: 05:30 in Bogotá is 10:30 UTC. Midnight is not early.
SELECT set_config('test.uid', pg_temp.id('e')::text, false);
SET ROLE authenticated;
SELECT public.set_my_timezone('America/Bogota');
SELECT public.set_my_timezone('Not/AZone');
DO $$ BEGIN
  BEGIN PERFORM * FROM public.player_timezones; ASSERT false, 'readable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public._award_match(gen_random_uuid()); ASSERT false, 'callable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT pg_temp.play('ai', 'e', NULL, 'o_wins', '', '2027-01-01 05:30+00');
DO $$ BEGIN ASSERT pg_temp.has('e') NOT LIKE '%early_bird%', 'half past midnight'; END $$;
SELECT pg_temp.play('ai', 'e', NULL, 'o_wins', '', '2027-01-02 10:30+00');
DO $$ BEGIN
  ASSERT pg_temp.has('e') LIKE '%early_bird%', 'half past five';
  ASSERT public._player_country(pg_temp.id('e')) = 'CO', 'country from the time zone';
END $$;

-- Ten countries.
INSERT INTO auth.users (id) SELECT pg_temp.id((10 + i)::text) FROM generate_series(1, 10) i;
INSERT INTO public.profiles (id, username, display_name, country_code)
  SELECT pg_temp.id((10 + i)::text), i::text, 'n', (ARRAY['AR','BR','CL','DE','ES','FR','IT','JP','MX','PE'])[i] FROM generate_series(1, 10) i;
SELECT pg_temp.play('online', 'b', (10 + i)::text, 'o_wins', '', '2027-02-01'::timestamptz + i * interval '1 hour') FROM generate_series(1, 9) i;
DO $$ BEGIN
  ASSERT pg_temp.has('b') NOT LIKE '%traveler%' AND pg_temp.has('b') LIKE '%diamond%', pg_temp.has('b');
END $$;
UPDATE public.profiles SET rating = 1990 WHERE id = pg_temp.id('20');
UPDATE public.profiles SET rating = 1990 WHERE id = pg_temp.id('b');
SELECT pg_temp.play('online', 'b', '20', 'x_wins', '', '2027-02-02');
DO $$ BEGIN
  ASSERT pg_temp.has('b') LIKE '%grandmaster%' AND pg_temp.has('b') LIKE '%traveler%', 'the rating after this match counts';
END $$;

-- A hundred matches.
SELECT pg_temp.play('ai', 'c', NULL, 'o_wins', '', '2027-03-01'::timestamptz + i * interval '1 minute') FROM generate_series(1, 92) i;
DO $$ BEGIN ASSERT pg_temp.has('c') NOT LIKE '%centurion%', 'ninety-nine'; END $$;
SELECT pg_temp.play('ai', 'c', NULL, 'o_wins', '', '2027-03-02');
DO $$ BEGIN ASSERT pg_temp.has('c') LIKE '%centurion%', 'a hundred'; END $$;

-- Guests earn nothing, and nobody awards their own.
SELECT pg_temp.play('online', 'ff', 'a', 'x_wins', :quick);
DO $$ BEGIN ASSERT pg_temp.has('ff') = '', 'guest'; END $$;
GRANT INSERT ON public.user_achievements TO authenticated;
SELECT set_config('test.uid', pg_temp.id('b')::text, false);
SET ROLE authenticated;
DO $$ BEGIN
  BEGIN INSERT INTO public.user_achievements (user_id, achievement_id) VALUES (auth.uid(), 'undefeated'); ASSERT false, 'self-awarded';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
-- Nor writes moves into the match of somebody else.
ALTER TABLE public.match_moves ENABLE ROW LEVEL SECURITY;
CREATE POLICY t ON public.matches FOR SELECT USING (true);
GRANT SELECT ON public.matches TO authenticated; GRANT INSERT ON public.match_moves TO authenticated;
CREATE FUNCTION pg_temp.add_move(n text, p_match uuid) RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('test.uid', pg_temp.id(n)::text, false);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.match_moves (match_id, move_number, player, macro_row, macro_col, micro_row, micro_col, timestamp_ms) VALUES (p_match, 1, 'x', 0, 0, 0, 0, 0);
  EXCEPTION WHEN insufficient_privilege THEN RESET ROLE; RETURN false; END;
  RESET ROLE; RETURN true;
END $$;
SELECT pg_temp.play('ai', 'a', NULL, 'x_wins') AS own_match, pg_temp.play('online', 'a', 'b', 'x_wins') AS served \gset
DO $$ BEGIN
  ASSERT pg_temp.add_move('a', (SELECT id FROM public.matches WHERE mode = 'ai' AND player_x_id = pg_temp.id('a') ORDER BY created_at DESC LIMIT 1)), 'own';
  ASSERT NOT pg_temp.add_move('b', (SELECT id FROM public.matches WHERE mode = 'ai' AND player_x_id = pg_temp.id('d') LIMIT 1)), 'somebody else''s';
  ASSERT NOT pg_temp.add_move('a', (SELECT id FROM public.matches WHERE mode = 'online' AND player_x_id = pg_temp.id('a') ORDER BY created_at DESC LIMIT 1)), 'the server''s';
END $$;
-- A rule that fails does not lose the match.
ALTER TABLE public.match_player_facts RENAME TO broken;
SELECT pg_temp.play('ai', 'a', NULL, 'x_wins', :quick) IS NOT NULL AS stored_anyway;
\echo server_achievements: OK
