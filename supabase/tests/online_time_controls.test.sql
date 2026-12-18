-- online_time_controls.test.sql — standalone test for
-- 20261218000004_online_time_controls.sql. Builds a minimal stub of the schema
-- in a scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name uttt-clock -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-clock psql -U postgres -f /s/tests/online_time_controls.test.sql; docker rm -f uttt-clock
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
-- As in the hosted project: new functions are executable by these roles by name.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT current_setting('test.uid')::uuid $$;
CREATE TABLE public.profiles (id uuid PRIMARY KEY);
\i /s/migrations/20260520000003_create_matches.sql
\i /s/migrations/20260520000004_create_match_moves.sql
\i /s/migrations/20260525000001_create_rooms.sql
\i /s/migrations/20260918000001_create_active_matches.sql
\i /s/migrations/20260918000003_active_match_rpcs.sql
\i /s/migrations/20260918000004_active_match_rpcs_lockdown_internal_fns.sql
\i /s/migrations/20260918000005_active_match_rpcs_revoke_anon.sql
\i /s/migrations/20261218000004_online_time_controls.sql
\i /s/migrations/20261218000004_online_time_controls.sql

INSERT INTO public.profiles VALUES ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
CREATE FUNCTION pg_temp.login(p text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('test.uid', '00000000-0000-0000-0000-00000000000' || p, false) $$;
-- Pretends the current turn started p_seconds ago.
CREATE FUNCTION pg_temp.think(p_seconds int) RETURNS void LANGUAGE sql AS
  $$ UPDATE public.active_matches SET last_turn_started_at = now() - make_interval(secs => p_seconds) $$;
CREATE FUNCTION pg_temp.clocks() RETURNS text LANGUAGE sql AS
  $$ SELECT time_remaining_x || ' ' || time_remaining_o || ' ' || move_count FROM public.active_matches $$;
CREATE FUNCTION pg_temp.raises(p_sql text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN EXECUTE p_sql; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;
\set M '''10000000-0000-0000-0000-000000000001'''
\set B '''00000000-0000-0000-0000-00000000000b'''

-- 5+3: once per accepted move, after deducting the elapsed time.
SELECT pg_temp.login('a');
SELECT public.start_online_match(p_match_id => :M, p_opponent_id => :B, p_my_side => 'x', p_my_name => 'A', p_opponent_name => 'B',
  p_time_control_seconds => 300, p_increment_seconds => 3, p_unlimited => false);
SELECT pg_temp.think(10);
DO $$ DECLARE r jsonb; BEGIN
  r := public.submit_online_move('10000000-0000-0000-0000-000000000001', 1, 0, 1);
  ASSERT r->>'time_remaining_x' = '293', 'returned clock ' || r;
  ASSERT pg_temp.clocks() = '293 300 1', 'stored clock ' || pg_temp.clocks();
END $$;

-- Stale and rejected moves add nothing.
SELECT pg_temp.login('b');
DO $$ DECLARE r jsonb; BEGIN
  r := public.submit_online_move('10000000-0000-0000-0000-000000000001', 1, 0, 1);
  ASSERT r->>'reason' = 'STALE_MOVE', 'stale ' || r;
  ASSERT pg_temp.raises($q$SELECT public.submit_online_move('10000000-0000-0000-0000-000000000001', 2, 0, 1)$q$) = 'INVALID_TURN', 'taken cell';
  PERFORM pg_temp.login('a');
  ASSERT pg_temp.raises($q$SELECT public.submit_online_move('10000000-0000-0000-0000-000000000001', 2, 1, 1)$q$) = 'INVALID_TURN', 'not their turn';
  ASSERT pg_temp.clocks() = '293 300 1', 'clock moved: ' || pg_temp.clocks();
END $$;

-- The increment does not save an expired clock, and the resume data keeps it.
SELECT pg_temp.think(20);
DO $$ DECLARE s jsonb := public.get_active_match(); BEGIN
  ASSERT (s->>'baseSeconds')::int = 300 AND (s->>'incrementSeconds')::int = 3 AND NOT (s->>'isUnlimited')::boolean, 'snapshot ' || s;
  ASSERT (s->>'turnElapsedSeconds')::int = 20 AND (s->>'timeRemainingO')::int = 300, 'snapshot clock ' || s;
END $$;
SELECT pg_temp.login('b');
SELECT pg_temp.think(300);
DO $$ BEGIN
  ASSERT pg_temp.raises($q$SELECT public.submit_online_move('10000000-0000-0000-0000-000000000001', 2, 1, 1)$q$) = 'TIME_EXPIRED', 'expired';
  ASSERT public.claim_online_timeout('10000000-0000-0000-0000-000000000001')->>'winner' = 'x', 'timeout winner';
END $$;

-- Unlimited: never expires, and the clock stands still.
SELECT pg_temp.login('a');
SELECT public.start_online_match('10000000-0000-0000-0000-000000000002', :B, 'x', 'A', 'B', 9999, 3, true);
SELECT pg_temp.think(20000);
DO $$ DECLARE s jsonb; BEGIN
  ASSERT pg_temp.raises($q$SELECT public.claim_online_timeout('10000000-0000-0000-0000-000000000002')$q$) = 'TIME_NOT_EXPIRED', 'unlimited claim';
  PERFORM public.submit_online_move('10000000-0000-0000-0000-000000000002', 1, 0, 1);
  ASSERT pg_temp.clocks() = '9999 9999 1', 'unlimited clock ' || pg_temp.clocks();
  s := public.get_active_match();
  ASSERT (s->>'isUnlimited')::boolean AND s->'baseSeconds' = 'null'::jsonb, 'unlimited snapshot ' || s;
  PERFORM public.resign_online_match('10000000-0000-0000-0000-000000000002');
END $$;

-- Older client: the call without the new parameters still works.
SELECT public.start_online_match(p_match_id => '10000000-0000-0000-0000-000000000003', p_opponent_id => :B, p_my_side => 'x',
  p_my_name => 'A', p_opponent_name => 'B', p_time_control_seconds => 300);
SELECT pg_temp.think(10);
SELECT public.submit_online_move('10000000-0000-0000-0000-000000000003', 1, 0, 1);
DO $$ BEGIN
  ASSERT pg_temp.clocks() = '290 300 1', 'old client clock ' || pg_temp.clocks();
  PERFORM public.resign_online_match('10000000-0000-0000-0000-000000000003');
  PERFORM public.start_online_match('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000b', 'x', 'A', 'B', 9999);
  ASSERT (SELECT is_unlimited FROM public.active_matches), 'old client 9999 is unlimited';
  PERFORM public.resign_online_match('10000000-0000-0000-0000-000000000004');
  ASSERT pg_temp.raises($q$SELECT public.start_online_match('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000b', 'x', 'A', 'B', 300, 61)$q$)
    LIKE '%active_matches_increment_range%', 'increment range';
END $$;

-- One signature, same grants as before.
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM pg_proc WHERE proname = 'start_online_match') = 1, 'overloaded';
  ASSERT (SELECT bool_and(prosecdef AND has_function_privilege('authenticated', oid, 'EXECUTE') AND NOT has_function_privilege('anon', oid, 'EXECUTE'))
          FROM pg_proc WHERE proname IN ('start_online_match', 'submit_online_move', 'claim_online_timeout', 'get_active_match')), 'grants';
END $$;
SELECT 'ALL ASSERTIONS PASSED';
