-- rated_private_rooms.test.sql — standalone test for
-- 20261218000007_rated_private_rooms.sql. Builds a minimal stub of the schema in
-- a scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name uttt-rated -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-rated psql -U postgres -f /s/tests/rated_private_rooms.test.sql; docker rm -f uttt-rated
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
CREATE SCHEMA auth; CREATE SCHEMA extensions;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, encrypted_password text, raw_user_meta_data jsonb, is_anonymous boolean NOT NULL DEFAULT false);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT current_setting('test.uid')::uuid $$;
CREATE TABLE public.profiles (id uuid PRIMARY KEY, username text, display_name text, rating integer NOT NULL DEFAULT 1000);
\i /s/migrations/20260520000002_create_user_stats.sql
\i /s/migrations/20260520000003_create_matches.sql
\i /s/migrations/20260520000004_create_match_moves.sql
\i /s/migrations/20260525000001_create_rooms.sql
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

INSERT INTO public.profiles (id, username, display_name, rating) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'a', 'A', 1000), ('00000000-0000-0000-0000-00000000000b', 'b', 'B', 1200),
  ('00000000-0000-0000-0000-00000000000c', 'c', 'C', 1000), ('00000000-0000-0000-0000-00000000000d', 'd', 'D', 1200),
  ('00000000-0000-0000-0000-00000000000e', 'e', 'E', 1000), ('00000000-0000-0000-0000-00000000000f', 'f', 'F', 1200),
  ('00000000-0000-0000-0000-000000000010', 'g', 'G', 1000), ('00000000-0000-0000-0000-000000000011', 'h', 'H', 1200);
INSERT INTO public.user_stats (user_id) SELECT id FROM public.profiles;
INSERT INTO auth.users (id, is_anonymous) SELECT id, false FROM public.profiles;
INSERT INTO public.profiles (id, username, display_name, rating) VALUES
  ('00000000-0000-0000-0000-000000000020', 'guest1', 'Guest1', 1000), ('00000000-0000-0000-0000-000000000021', 'guest2', 'Guest2', 1200);
INSERT INTO public.user_stats (user_id) VALUES ('00000000-0000-0000-0000-000000000020'), ('00000000-0000-0000-0000-000000000021');
INSERT INTO auth.users (id, is_anonymous) VALUES ('00000000-0000-0000-0000-000000000020', true), ('00000000-0000-0000-0000-000000000021', true);
CREATE FUNCTION pg_temp.login(p text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('test.uid', '00000000-0000-0000-0000-' || lpad(p, 12, '0'), false) $$;
CREATE FUNCTION pg_temp.rating(p text) RETURNS int LANGUAGE sql AS
  $$ SELECT rating FROM public.profiles WHERE id = ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.wins(p text) RETURNS text LANGUAGE sql AS
  $$ SELECT wins || '/' || losses || '/' || total_matches FROM public.user_stats
     WHERE user_id = ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.m(n int) RETURNS uuid LANGUAGE sql AS
  $$ SELECT ('10000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

-- Casual: A (1000) wins by resignation of B (1200). Ratings stay, stats move.
SELECT pg_temp.login('a');
SELECT public.start_online_match(pg_temp.m(1), '00000000-0000-0000-0000-00000000000b', 'x', 'A', 'B', 300, 0, false, false);
DO $$ BEGIN
  ASSERT (SELECT is_rated FROM public.active_matches WHERE id = pg_temp.m(1)) = false, 'stored casual';
  ASSERT (public.get_active_match()->>'isRated') = 'false', 'resumed as casual';
  UPDATE public.active_matches SET started_at = now() - interval '300 seconds' WHERE id = pg_temp.m(1);
  ASSERT (public.get_active_match()->>'elapsedSeconds')::integer = 300, 'resume carries the time since the start';
END $$;
SELECT pg_temp.login('b');
SELECT public.resign_online_match(pg_temp.m(1));
DO $$ BEGIN
  ASSERT (SELECT is_rated FROM public.matches WHERE id = pg_temp.m(1)) = false, 'archived casual';
  ASSERT (SELECT rating_change_x || ' ' || rating_change_o FROM public.matches WHERE id = pg_temp.m(1)) = '0 0', 'zero changes';
  ASSERT pg_temp.rating('a') = 1000 AND pg_temp.rating('b') = 1200, 'casual leaves ratings';
  ASSERT pg_temp.wins('a') = '1/0/1' AND pg_temp.wins('b') = '0/1/1', 'casual counts in stats ' || pg_temp.wins('a') || ' ' || pg_temp.wins('b');
END $$;

-- Rated explicitly: C (1000) beats D (1200) by abandonment claim.
SELECT pg_temp.login('c');
SELECT public.start_online_match(pg_temp.m(2), '00000000-0000-0000-0000-00000000000d', 'x', 'C', 'D', 300, 0, false, true);
SELECT public.claim_online_abandonment(pg_temp.m(2));
DO $$ BEGIN
  ASSERT (SELECT is_rated FROM public.matches WHERE id = pg_temp.m(2)) = true, 'archived rated';
  ASSERT pg_temp.rating('c') = 1024 AND pg_temp.rating('d') = 1176, 'rated moves both ' || pg_temp.rating('c') || ' ' || pg_temp.rating('d');
END $$;

-- A call without the new parameter is rated.
SELECT pg_temp.login('e');
SELECT public.start_online_match(p_match_id => pg_temp.m(3), p_opponent_id => '00000000-0000-0000-0000-00000000000f', p_my_side => 'x',
  p_my_name => 'E', p_opponent_name => 'F', p_time_control_seconds => 300);
DO $$ BEGIN ASSERT (public.get_active_match()->>'isRated') = 'true', 'default rated'; END $$;
SELECT public.resign_online_match(pg_temp.m(3));
DO $$ BEGIN
  ASSERT pg_temp.rating('e') = 992 AND pg_temp.rating('f') = 1208, 'default match is rated';
END $$;

-- Casual ends by timeout and by a grid victory: still no rating change.
SELECT pg_temp.login('10');
SELECT public.start_online_match(pg_temp.m(4), '00000000-0000-0000-0000-000000000011', 'x', 'G', 'H', 10, 0, false, false);
UPDATE public.active_matches SET last_turn_started_at = now() - interval '20 seconds';
SELECT public.claim_online_timeout(pg_temp.m(4));
DO $$ BEGIN
  ASSERT pg_temp.rating('10') = 1000 AND pg_temp.rating('11') = 1200, 'casual timeout';
  ASSERT pg_temp.wins('11') = '1/0/1', 'timeout counts in stats';
END $$;
SELECT public.start_online_match(pg_temp.m(5), '00000000-0000-0000-0000-000000000011', 'x', 'G', 'H', 300, 0, false, false);
DO $$ BEGIN
  -- A full grid is too long to script: finish through the internal helper, as
  -- submit_online_move does.
  PERFORM public._finish_active_match(pg_temp.m(5), 'x', 'grid_victory');
  ASSERT pg_temp.rating('10') = 1000 AND pg_temp.rating('11') = 1200, 'casual grid victory';
  ASSERT pg_temp.wins('10') = '1/1/2', 'second casual win counted ' || pg_temp.wins('10');
END $$;


-- A guest on either side makes the match casual, whatever was asked or omitted.
-- Guest host (0x20) against account B.
SELECT pg_temp.login('20');
SELECT public.start_online_match(pg_temp.m(7), '00000000-0000-0000-0000-00000000000b', 'x', 'G', 'B', 300, 0, false, true);
DO $$ BEGIN ASSERT (public.get_active_match()->>'isRated') = 'false', 'guest host asked rated'; END $$;
SELECT public.resign_online_match(pg_temp.m(7));
DO $$ BEGIN
  ASSERT (SELECT is_rated FROM public.matches WHERE id = pg_temp.m(7)) = false, 'guest host archived casual';
  ASSERT pg_temp.rating('20') = 1000 AND pg_temp.rating('b') = 1200, 'guest host leaves ratings';
END $$;
-- Account joiner against guest (0x21), parameter omitted.
SELECT pg_temp.login('c');
SELECT public.start_online_match(p_match_id => pg_temp.m(8), p_opponent_id => '00000000-0000-0000-0000-000000000021', p_my_side => 'x',
  p_my_name => 'C', p_opponent_name => 'G2', p_time_control_seconds => 300);
DO $$ BEGIN ASSERT (public.get_active_match()->>'isRated') = 'false', 'guest joiner, parameter omitted'; END $$;
SELECT public.resign_online_match(pg_temp.m(8));
DO $$ BEGIN
  ASSERT pg_temp.rating('c') = 1024 AND pg_temp.rating('21') = 1200, 'guest joiner leaves ratings ' || pg_temp.rating('c') || ' ' || pg_temp.rating('21');
END $$;
-- Linking an account mid-match does not change what was stored.
SELECT pg_temp.login('20');
SELECT public.start_online_match(pg_temp.m(9), '00000000-0000-0000-0000-00000000000f', 'x', 'G', 'F', 300, 0, false, true);
UPDATE auth.users SET is_anonymous = false WHERE id = '00000000-0000-0000-0000-000000000020';
DO $$ BEGIN ASSERT (SELECT is_rated FROM public.active_matches WHERE id = pg_temp.m(9)) = false, 'linking mid-match'; END $$;
SELECT public.resign_online_match(pg_temp.m(9));
DO $$ BEGIN ASSERT pg_temp.rating('20') = 1000, 'linked account still unrated for that match'; END $$;
-- Two accounts are still rated when asked, and by default (covered above for A/C/E).

-- The value cannot be changed or forced by a client.
SELECT pg_temp.login('a');
SELECT public.start_online_match(pg_temp.m(6), '00000000-0000-0000-0000-00000000000b', 'x', 'A', 'B', 300, 0, false, false);
SET ROLE authenticated;
DO $$ DECLARE n int; BEGIN
  UPDATE public.active_matches SET is_rated = true WHERE id = pg_temp.m(6);
  GET DIAGNOSTICS n = ROW_COUNT;
  ASSERT n = 0, 'client updated is_rated';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
RESET ROLE;
DO $$ BEGIN ASSERT (SELECT is_rated FROM public.active_matches WHERE id = pg_temp.m(6)) = false, 'is_rated changed'; END $$;

-- One signature; grants as before.
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM pg_proc WHERE proname = 'start_online_match') = 1, 'overloaded';
  ASSERT (SELECT bool_and(prosecdef AND has_function_privilege('authenticated', oid, 'EXECUTE') AND NOT has_function_privilege('anon', oid, 'EXECUTE'))
          FROM pg_proc WHERE proname IN ('start_online_match', 'get_active_match')), 'grants';
  ASSERT NOT has_function_privilege('authenticated', 'public._finish_active_match(uuid, text, text)', 'EXECUTE'), 'finish locked down';
END $$;
SELECT 'ALL ASSERTIONS PASSED';
