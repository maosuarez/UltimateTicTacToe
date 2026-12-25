-- server_hardening.test.sql — standalone test for 20261224220233_server_hardening.sql.
-- Applies EVERY migration in order to a scratch database, so it also proves that
-- the repository can rebuild the schema. It never touches a real project. Run:
--   docker run --rm -d --name uttt-test -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec -w /s/tests uttt-test sh -c "psql -U postgres -f server_hardening.test.sql"; docker rm -f uttt-test
\set ON_ERROR_STOP on
SET client_min_messages = warning;
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE supabase_auth_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE SCHEMA realtime; CREATE SCHEMA cron;
CREATE EXTENSION pgcrypto SCHEMA extensions;
GRANT USAGE ON SCHEMA auth, realtime, public TO anon, authenticated;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text, encrypted_password text,
  raw_user_meta_data jsonb, is_anonymous boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;
CREATE TABLE realtime.messages (extension text, topic text);
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql STABLE AS $$ SELECT ''::text $$;
CREATE FUNCTION cron.schedule(text, text, text) RETURNS bigint LANGUAGE sql AS $$ SELECT 1::bigint $$;
CREATE PUBLICATION supabase_realtime;
\i /s/migrations/20260520000001_create_profiles.sql
\i /s/migrations/20260520000002_create_user_stats.sql
\i /s/migrations/20260520000003_create_matches.sql
\i /s/migrations/20260520000004_create_match_moves.sql
\i /s/migrations/20260520000005_rls_policies.sql
\i /s/migrations/20260520000006_triggers_and_functions.sql
\i /s/migrations/20260525000001_create_rooms.sql
\i /s/migrations/20260525000002_achievements.sql
\i /s/migrations/20260525000003_friendships.sql
\i /s/migrations/20260526000001_friendships_send_by_id_policy.sql
\i /s/migrations/20260526000002_rooms_add_is_public.sql
\i /s/migrations/20260918000001_create_active_matches.sql
\i /s/migrations/20260918000002_active_matches_rls.sql
\i /s/migrations/20260918000003_active_match_rpcs.sql
\i /s/migrations/20260918000004_active_match_rpcs_lockdown_internal_fns.sql
\i /s/migrations/20260918000005_active_match_rpcs_revoke_anon.sql
\i /s/migrations/20260919000001_guest_username_generation.sql
\i /s/migrations/20260919000002_claim_online_abandonment.sql
\i /s/migrations/20260919000003_rooms_host_id.sql
\i /s/migrations/20260921000001_ai_models_registry.sql
\i /s/migrations/20260921000002_tournament_results.sql
\i /s/migrations/20260923000001_online_tournaments.sql
\i /s/migrations/20260923000002_ai_models_community_read.sql
\i /s/migrations/20260923044217_sync_match_stats_and_username.sql
\i /s/migrations/20260923044231_realtime_rooms_and_friendships.sql
\i /s/migrations/20260923143032_unify_username_and_display_name.sql
\i /s/migrations/20260924000001_tournament_series.sql
\i /s/migrations/20260925000001_purge_black_box_models.sql
\i /s/migrations/20260926000001_admin_console.sql
\i /s/migrations/20261128000001_oauth_profile_provisioning.sql
\i /s/migrations/20261129000001_lockdown_profile_provisioning_fns.sql
\i /s/migrations/20261129000002_advisor_hardening.sql
\i /s/migrations/20261218000001_model_retirement.sql
\i /s/migrations/20261218000002_tournament_verification.sql
\i /s/migrations/20261218000003_exclude_local_matches_from_stats.sql
\i /s/migrations/20261218000004_online_time_controls.sql
\i /s/migrations/20261218000005_friend_presence.sql
\i /s/migrations/20261218000006_elo_rating.sql
\i /s/migrations/20261218000007_rated_private_rooms.sql
\i /s/migrations/20261219000001_active_match_elapsed.sql
\i /s/migrations/20261221000001_ephemeral_guests.sql
\i /s/migrations/20261222042137_delete_account.sql
\i /s/migrations/20261223235745_friend_challenges.sql
\i /s/migrations/20261224051211_server_achievements.sql
\i /s/migrations/20261224051234_one_live_match.sql
\i /s/migrations/20261224220233_server_hardening.sql
\i /s/migrations/20261225034147_drop_relay_packages.sql

-- ─── Helpers ─────────────────────────────────────────────────────────────────
CREATE FUNCTION pg_temp.id(n text) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
INSERT INTO auth.users (id, email, raw_user_meta_data)
SELECT pg_temp.id(n), n || '@test.dev', jsonb_build_object('username', 'player_' || n) FROM unnest(ARRAY['a','b','c','d']) n;

-- Runs a statement as a signed-in user ('' = no session) and gives its value, or the error.
CREATE FUNCTION pg_temp.run(n text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v text; k integer;
BEGIN
  PERFORM set_config('test.uid', CASE WHEN n = '' THEN '' ELSE pg_temp.id(n)::text END, false);
  IF n = '' THEN SET LOCAL ROLE anon; ELSE SET LOCAL ROLE authenticated; END IF;
  BEGIN
    IF q ~* '^\s*select' THEN EXECUTE q INTO v;
    ELSE EXECUTE q; GET DIAGNOSTICS k = ROW_COUNT; v := k || ' rows'; END IF;
  EXCEPTION WHEN OTHERS THEN v := SQLERRM; END;
  RESET ROLE;
  RETURN v;
END $$;
-- X starts against O; gives the match id.
CREATE FUNCTION pg_temp.start(x text, o text, secs integer DEFAULT 300) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE m uuid := gen_random_uuid(); r text;
BEGIN
  r := pg_temp.run(x, format('SELECT start_online_match(%L, %L, ''x'', ''fake name'', ''other fake'', %s)', m, pg_temp.id(o), secs));
  IF r !~ '"ok": true' THEN RAISE EXCEPTION 'start: %', r; END IF;
  RETURN m;
END $$;
CREATE FUNCTION pg_temp.move(n text, m uuid, num integer, sb integer, cell integer) RETURNS text LANGUAGE sql AS $$
  SELECT CASE WHEN r ~ '"ok": true' THEN 'ok' ELSE r END
  FROM pg_temp.run(n, format('SELECT submit_online_move(%L, %s, %s, %s)', m, num, sb, cell)) r
$$;
CREATE FUNCTION pg_temp.claim(n text, m uuid) RETURNS text LANGUAGE sql AS $$
  SELECT CASE WHEN r ~ '"ok": true' THEN 'ok' ELSE r END FROM pg_temp.run(n, format('SELECT claim_online_abandonment(%L)', m)) r
$$;

DO $$
DECLARE m uuid; r text;
BEGIN
  -- Profiles
  ASSERT pg_temp.run('a', 'UPDATE profiles SET rating = 3000 WHERE id = auth.uid()') LIKE 'permission denied%', 'own rating';
  ASSERT pg_temp.run('a', 'UPDATE profiles SET bio = ''hi'', avatar_url = ''preset:fox'' WHERE id = auth.uid()') = '1 rows', 'own bio';
  ASSERT pg_temp.run('a', 'UPDATE profiles SET bio = ''x'' WHERE id <> auth.uid()') = '0 rows', 'bio of others';
  ASSERT pg_temp.run('a', 'UPDATE profiles SET username = ''PLAYER_B'' WHERE id = auth.uid()') LIKE 'duplicate key%', 'same name in capitals';
  ASSERT pg_temp.run('a', 'UPDATE profiles SET username = ''a b<c>'' WHERE id = auth.uid()') LIKE '%profiles_username_format%', 'format';
  -- A sign-up with a taken name still works, with a suffix.
  INSERT INTO auth.users (id, raw_user_meta_data) VALUES (pg_temp.id('e'), '{"username": "PLAYER_A"}');
  ASSERT (SELECT username ~ '^PLAYER_A_\d{4}$' FROM public.profiles WHERE id = pg_temp.id('e')), 'suffix';
  INSERT INTO auth.users (id, is_anonymous) VALUES (pg_temp.id('f'), true);
  ASSERT (SELECT username LIKE 'Guest\_%' AND is_guest FROM public.profiles WHERE id = pg_temp.id('f')), 'guest';

  -- Rooms
  ASSERT pg_temp.run('', 'INSERT INTO rooms (code, host_name) VALUES (''AAA-111'', ''x'')') LIKE 'permission denied%', 'no session';
  ASSERT pg_temp.run('a', format('INSERT INTO rooms (code, host_name, host_id, is_public) VALUES (''AAA-111'', ''x'', %L, true)', pg_temp.id('b'))) LIKE '%row-level security%', 'in the name of others';
  ASSERT pg_temp.run('a', 'INSERT INTO rooms (code, host_name, host_elo, host_id, is_public) VALUES (''AAA-111'', ''Champion'', 2900, auth.uid(), true)') = '1 rows', 'own room';
  ASSERT (SELECT host_name = 'player_a' AND host_elo = 1000 FROM public.rooms), 'the host is who they are';
  ASSERT pg_temp.run('a', 'INSERT INTO rooms (code, host_name, host_id, is_public) VALUES (''PRI-111'', ''x'', auth.uid(), false)') = '1 rows', 'private';
  ASSERT pg_temp.run('b', 'SELECT string_agg(code, '','') FROM rooms') = 'AAA-111', 'private codes are not listed';
  ASSERT pg_temp.run('b', 'UPDATE rooms SET status = ''finished''') = '0 rows', 'close the rooms of others';
  ASSERT pg_temp.run('b', 'DELETE FROM rooms') = '0 rows', 'delete the rooms of others';
  ASSERT pg_temp.run('a', 'UPDATE rooms SET status = ''playing'' WHERE code = ''AAA-111''') = '1 rows', 'own status';
  ASSERT pg_temp.run('a', 'UPDATE rooms SET host_elo = 1') LIKE 'permission denied%', 'only the status';
  ASSERT pg_temp.run('a', 'DELETE FROM rooms') = '2 rows', 'own rooms';

  -- Stored matches
  ASSERT pg_temp.run('a', format('INSERT INTO matches (mode, player_x_id, player_o_id, player_x_name, player_o_name, result, total_moves, duration_seconds, started_at, ended_at) VALUES (''ai'', auth.uid(), %L, ''a'', ''b'', ''x_wins'', 9, 9, now(), now())', pg_temp.id('b'))) LIKE '%row-level security%', 'a defeat for somebody else';
  r := pg_temp.run('a', 'INSERT INTO matches (mode, player_x_id, player_x_name, player_o_name, result, total_moves, duration_seconds, started_at, ended_at) VALUES (''ai'', auth.uid(), ''a'', ''bot'', ''x_wins'', 9, 9, now(), now())');
  ASSERT r = '1 rows', 'against the computer: ' || r;
  ASSERT (SELECT losses = 0 FROM public.user_stats WHERE user_id = pg_temp.id('b')), 'b did not play';

  -- Friendships
  ASSERT pg_temp.run('a', format('INSERT INTO friendships (requester_id, addressee_id) VALUES (auth.uid(), %L)', pg_temp.id('b'))) = '1 rows', 'request';
  ASSERT pg_temp.run('b', format('INSERT INTO friendships (requester_id, addressee_id) VALUES (auth.uid(), %L)', pg_temp.id('a'))) LIKE 'duplicate key%', 'the same pair the other way';
  ASSERT pg_temp.run('b', 'UPDATE friendships SET status = ''accepted''') = '1 rows', 'accept';

  -- Start
  ASSERT pg_temp.run('a', format('SELECT start_online_match(gen_random_uuid(), %L, ''o'', ''a'', ''b'', 1)', pg_temp.id('b'))) = 'INVALID_TIME_CONTROL', 'one second';
  ASSERT pg_temp.run('a', format('SELECT start_online_match((SELECT id FROM matches LIMIT 1), %L, ''x'', ''a'', ''b'', 300)', pg_temp.id('b'))) = 'INVALID_MATCH', 'stored id';

  -- A rival who never played loses nothing.
  m := pg_temp.start('a', 'b');
  ASSERT (SELECT player_x_name = 'player_a' AND player_o_name = 'player_b' FROM public.active_matches), 'names of the accounts';
  ASSERT pg_temp.claim('a', m) = 'OPPONENT_PRESENT', 'claim at once';
  ASSERT pg_temp.move('a', m, 1, 4, 4) = 'ok', 'first move';
  UPDATE public.active_matches SET last_turn_started_at = now() - interval '10 minutes';
  r := pg_temp.run('a', format('SELECT claim_online_timeout(%L)', m));
  ASSERT r ~ '"ok": true', 'timeout';
  ASSERT NOT EXISTS (SELECT 1 FROM public.matches WHERE id = m) AND NOT EXISTS (SELECT 1 FROM public.active_matches), 'no trace';
  ASSERT (SELECT count(*) = 2 FROM public.profiles WHERE rating = 1000 AND id IN (pg_temp.id('a'), pg_temp.id('b'))), 'no rating';
  -- And is free again after two minutes.
  m := pg_temp.start('a', 'b');
  UPDATE public.active_matches SET started_at = now() - interval '3 minutes';
  ASSERT pg_temp.run('b', 'SELECT get_active_match()') IS NULL, 'released';

  -- The forced board
  m := pg_temp.start('a', 'b');
  ASSERT pg_temp.move('a', m, 1, 4, 0) = 'ok', '1';
  ASSERT pg_temp.move('b', m, 2, 5, 0) = 'INVALID_TURN', 'another board';
  ASSERT pg_temp.move('b', m, 2, 0, 4) = 'ok', '2';
  ASSERT pg_temp.move('a', m, 3, 4, 1) = 'ok', '3';
  ASSERT pg_temp.move('b', m, 4, 1, 4) = 'ok', '4';
  ASSERT pg_temp.move('a', m, 5, 4, 2) = 'ok', '5: X takes board 4';
  ASSERT pg_temp.move('b', m, 6, 2, 4) = 'ok', '6: points to a decided board';
  ASSERT pg_temp.move('a', m, 7, 4, 5) = 'INVALID_TURN', 'a decided board';
  ASSERT pg_temp.move('a', m, 7, 8, 8) = 'ok', '7: free choice';

  -- Abandonment. b has the turn and an old version, which says nothing.
  ASSERT pg_temp.claim('a', m) = 'OPPONENT_PRESENT', 'thinking';
  UPDATE public.active_matches SET last_turn_started_at = now() - interval '40 seconds';
  ASSERT pg_temp.claim('b', m) = 'OPPONENT_PRESENT', 'a does not owe a move';
  r := pg_temp.run('b', format('SELECT touch_online_match(%L)', m));
  ASSERT COALESCE(r, '') = '', 'b says it is there: ' || r;
  ASSERT pg_temp.claim('a', m) = 'OPPONENT_PRESENT', 'long thought, but present';
  PERFORM pg_temp.run('c', format('SELECT touch_online_match(%L)', m));
  ASSERT (SELECT seen_x_at IS NULL AND seen_o_at IS NOT NULL FROM public.active_matches), 'only for oneself';
  UPDATE public.active_matches SET seen_o_at = now() - interval '26 seconds';
  ASSERT pg_temp.claim('c', m) = 'NOT_A_PARTICIPANT', 'a stranger';
  ASSERT pg_temp.claim('a', m) = 'ok', 'gone';
  ASSERT (SELECT result = 'x_wins' AND rating_change_x = 16 AND total_moves = 7 FROM public.matches WHERE id = m), 'stored and rated';

  -- Username sign-in still locks after five failures.
  UPDATE auth.users SET encrypted_password = extensions.crypt('secret', extensions.gen_salt('bf', 4)) WHERE id = pg_temp.id('a');
  ASSERT pg_temp.run('', 'SELECT get_email_for_credentials(''Player_A'', ''secret'')') = 'a@test.dev', 'right password';
  FOR i IN 1..5 LOOP PERFORM pg_temp.run('', 'SELECT get_email_for_credentials(''player_a'', ''no'')'); END LOOP;
  ASSERT pg_temp.run('', 'SELECT get_email_for_credentials(''player_a'', ''secret'')') IS NULL, 'locked';

  -- Privileges
  ASSERT NOT EXISTS (
    SELECT 1 FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND grantee = 'anon' AND privilege_type NOT IN ('SELECT')
  ), 'anon only reads';
END $$;
\echo server_hardening: OK
