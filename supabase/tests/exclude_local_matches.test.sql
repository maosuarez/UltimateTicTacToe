-- exclude_local_matches.test.sql — standalone test for
-- 20261218000003_exclude_local_matches_from_stats.sql. Builds a minimal stub of
-- the schema in a scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name uttt-stats -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-stats psql -U postgres -f /s/tests/exclude_local_matches.test.sql; docker rm -f uttt-stats
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated;
CREATE SCHEMA auth; CREATE SCHEMA extensions;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, encrypted_password text, raw_user_meta_data jsonb);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
CREATE TABLE public.profiles (id uuid PRIMARY KEY, username text, display_name text, rating integer NOT NULL DEFAULT 1000);
\i /s/migrations/20260520000002_create_user_stats.sql
\i /s/migrations/20260520000003_create_matches.sql
\i /s/migrations/20260923044217_sync_match_stats_and_username.sql

INSERT INTO public.profiles (id, username) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'ana'), ('00000000-0000-0000-0000-00000000000b', 'beto'), ('00000000-0000-0000-0000-00000000000c', 'solo');
INSERT INTO public.user_stats (user_id) SELECT id FROM public.profiles;

CREATE FUNCTION pg_temp.play(p_mode text, p_x text, p_o text, p_result text, p_minute int, p_moves int DEFAULT 20) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.matches (mode, player_x_id, player_o_id, player_x_name, player_o_name, result, total_moves, duration_seconds, started_at, ended_at)
  SELECT p_mode, (SELECT id FROM public.profiles WHERE username = p_x), (SELECT id FROM public.profiles WHERE username = p_o),
         COALESCE(p_x, 'Guest'), COALESCE(p_o, 'Guest'), p_result, p_moves, 60,
         '2026-01-01'::timestamptz, '2026-01-01'::timestamptz + make_interval(mins => p_minute)
$$;
CREATE FUNCTION pg_temp.stats(p_username text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' ', total_matches, wins, losses, draws, win_streak, best_win_streak, total_moves, average_move_time_ms,
                   COALESCE(extract(minute FROM last_match_at)::int::text, '-'), rating)
  FROM public.user_stats JOIN public.profiles ON id = user_id WHERE username = p_username
$$;

-- History recorded under the old rule. The local win at minute 2 sits between
-- two online wins and the local loss at minute 4 broke Ana's streak.
SELECT pg_temp.play('online', 'ana', 'beto', 'x_wins', 1);
SELECT pg_temp.play('local',  'ana', NULL,   'x_wins', 2);
SELECT pg_temp.play('online', 'beto', 'ana', 'o_wins', 3);
SELECT pg_temp.play('local',  'ana', NULL,   'o_wins', 4);
SELECT pg_temp.play('ai',     'ana', NULL,   'draw',   5, 40);
SELECT pg_temp.play('online', 'ana', 'beto', 'abandoned', 6);
SELECT pg_temp.play('local',  'solo', NULL,  'x_wins', 7);
DO $$ BEGIN
  ASSERT pg_temp.stats('ana')  = '5 3 1 1 0 3 120 2500 5 1030', 'precondition ana: ' || pg_temp.stats('ana');
  ASSERT pg_temp.stats('solo') = '1 1 0 0 1 1 20 3000 7 1000', 'precondition solo: ' || pg_temp.stats('solo');
END $$;

\i /s/migrations/20261218000003_exclude_local_matches_from_stats.sql
CREATE TEMP TABLE first_run AS SELECT username, pg_temp.stats(username) AS stats FROM public.profiles;
DO $$ BEGIN
  ASSERT pg_temp.stats('ana')  = '3 2 0 1 2 2 80 2250 5 1030', 'rebuilt ana: ' || pg_temp.stats('ana');
  ASSERT pg_temp.stats('beto') = '2 0 2 0 0 0 40 3000 3 980', 'rebuilt beto: ' || pg_temp.stats('beto');
  ASSERT pg_temp.stats('solo') = '0 0 0 0 0 0 0 0 - 1000', 'rebuilt solo: ' || pg_temp.stats('solo');
  ASSERT (SELECT count(*) FROM public.matches) = 7, 'matches are kept';
  ASSERT NOT EXISTS (
    SELECT FROM public.user_stats s
    LEFT JOIN (
      SELECT uid, count(*) AS n, count(*) FILTER (WHERE result = win) AS w,
             count(*) FILTER (WHERE result = 'draw') AS d, sum(total_moves) AS moves, max(ended_at) AS last
      FROM (
        SELECT player_x_id AS uid, 'x_wins' AS win, * FROM public.matches
        UNION ALL SELECT player_o_id, 'o_wins', * FROM public.matches
      ) m WHERE mode <> 'local' AND result <> 'abandoned' GROUP BY uid
    ) f ON f.uid = s.user_id
    WHERE (s.total_matches, s.wins, s.draws, s.losses, s.total_moves, s.last_match_at)
      IS DISTINCT FROM (COALESCE(f.n, 0), COALESCE(f.w, 0), COALESCE(f.d, 0), COALESCE(f.n - f.w - f.d, 0), COALESCE(f.moves, 0), f.last)
  ), 'stats differ from a fresh aggregation';
END $$;

-- Running it again changes nothing.
\i /s/migrations/20261218000003_exclude_local_matches_from_stats.sql
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT FROM first_run WHERE stats <> pg_temp.stats(username)), 'second run changed the stats';
END $$;

-- New matches: local changes nothing, AI and online count as before.
SELECT pg_temp.play('local', 'ana', NULL, 'x_wins', 10);
SELECT pg_temp.play('local', 'ana', 'ana', 'o_wins', 11);
DO $$ BEGIN
  ASSERT pg_temp.stats('ana') = '3 2 0 1 2 2 80 2250 5 1030', 'local match counted: ' || pg_temp.stats('ana');
END $$;
SELECT pg_temp.play('ai', 'ana', NULL, 'x_wins', 12);
SELECT pg_temp.play('online', 'ana', 'beto', 'o_wins', 13);
DO $$ BEGIN
  ASSERT pg_temp.stats('ana')  = '5 3 1 1 0 3 120 2500 13 1020', 'ai/online ana: ' || pg_temp.stats('ana');
  ASSERT pg_temp.stats('beto') = '3 1 2 0 1 1 60 3000 13 995', 'online beto: ' || pg_temp.stats('beto');
  ASSERT NOT EXISTS (
    SELECT FROM pg_proc p, unnest(ARRAY['anon', 'authenticated']) r
    WHERE p.proname IN ('_apply_match_to_stats', '_apply_match_to_player', 'handle_match_completed')
      AND has_function_privilege(r, p.oid, 'EXECUTE')
  ), 'internal functions are callable by clients';
  ASSERT (SELECT bool_and(prosecdef AND proconfig = ARRAY['search_path=public']) FROM pg_proc
          WHERE proname IN ('_apply_match_to_stats', '_apply_match_to_player', 'handle_match_completed')), 'definer/search_path lost';
END $$;
SELECT 'ALL ASSERTIONS PASSED';
