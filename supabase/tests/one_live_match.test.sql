-- one_live_match.test.sql — standalone test for 20261224051234_one_live_match.sql. Builds a minimal stub of the
-- schema in a scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name uttt-test -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-test psql -U postgres -f /s/tests/one_live_match.test.sql; docker rm -f uttt-test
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

\i /s/migrations/20261224051211_server_achievements.sql
\i /s/migrations/20261224051234_one_live_match.sql
CREATE FUNCTION pg_temp.id(n text) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-0000-0000-0000000000' || lpad(n, 2, '0'))::uuid $$;

INSERT INTO auth.users (id) SELECT pg_temp.id(n) FROM unnest(ARRAY['a','b','c','d']) n;
INSERT INTO public.profiles (id, username, display_name) SELECT id, right(id::text, 1), 'n' FROM auth.users;
CREATE FUNCTION pg_temp.start(x text, o text, p_unlimited boolean DEFAULT false) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('test.uid', pg_temp.id(x)::text, false);
  PERFORM public.start_online_match(gen_random_uuid(), pg_temp.id(o), 'x', x, o, 300, 0, p_unlimited);
  RETURN 'ok';
EXCEPTION WHEN raise_exception THEN RETURN SQLERRM;
END $$;
CREATE FUNCTION pg_temp.list(host text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.rooms (code, host_name, host_id) VALUES (gen_random_uuid()::text, host, pg_temp.id(host));
  RETURN 'ok';
EXCEPTION WHEN raise_exception THEN RETURN SQLERRM;
END $$;

DO $$ BEGIN
  ASSERT pg_temp.start('a', 'a') <> 'ok', 'against oneself';
  ASSERT pg_temp.list('a') = 'ok' AND pg_temp.list('c') = 'ok', 'both wait in a room';
  ASSERT pg_temp.start('a', 'b') = 'ok', 'first match';
  ASSERT (SELECT array_agg(host_name) FROM public.rooms) = ARRAY['c'], 'only the player who started leaves the list';
  ASSERT pg_temp.list('a') = 'ALREADY_ACTIVE' AND pg_temp.list('b') = 'ALREADY_ACTIVE', 'no room while playing';
  ASSERT pg_temp.start('a', 'c') = 'ALREADY_ACTIVE' AND pg_temp.start('c', 'b') = 'ALREADY_ACTIVE', 'no second match for either';

  -- Out of time, but the apps still have half a minute to say so themselves.
  UPDATE public.active_matches SET last_turn_started_at = now() - interval '320 seconds';
  PERFORM set_config('test.uid', pg_temp.id('b')::text, false);
  ASSERT public.get_active_match() IS NOT NULL, 'left to the apps';
  UPDATE public.active_matches SET last_turn_started_at = now() - interval '331 seconds';
  ASSERT public.get_active_match() IS NULL, 'settled';
  ASSERT (SELECT result FROM public.matches) = 'o_wins', 'the player to move loses';
  ASSERT pg_temp.list('a') = 'ok', 'free again';

  ASSERT pg_temp.start('c', 'd', true) = 'ok', 'no clock';
  UPDATE public.active_matches SET last_turn_started_at = now() - interval '23 hours';
  ASSERT pg_temp.start('a', 'd') = 'ALREADY_ACTIVE', 'a slow match is alive';
  UPDATE public.active_matches SET last_turn_started_at = now() - interval '25 hours';
  ASSERT pg_temp.start('a', 'd') = 'ok', 'an abandoned one does not hold the rival';
END $$;
\echo one_live_match: OK
