-- elo_rating.test.sql — standalone test for 20261218000006_elo_rating.sql. Builds
-- a minimal stub of the schema in a scratch database, so it never touches a real
-- project. Run:
--   docker run --rm -d --name uttt-elo -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-elo psql -U postgres -f /s/tests/elo_rating.test.sql; docker rm -f uttt-elo
-- The simultaneous-finish checks open real second sessions through dblink
-- (contrib, included in the postgres image) over the local socket.
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated;
CREATE SCHEMA auth; CREATE SCHEMA extensions;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, encrypted_password text, raw_user_meta_data jsonb);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
CREATE TABLE public.profiles (id uuid PRIMARY KEY, username text, display_name text, rating integer NOT NULL DEFAULT 1000);
\i /s/migrations/20260520000002_create_user_stats.sql
\i /s/migrations/20260520000003_create_matches.sql
\i /s/migrations/20260923044217_sync_match_stats_and_username.sql
\i /s/migrations/20261218000003_exclude_local_matches_from_stats.sql
\i /s/migrations/20261218000006_elo_rating.sql
CREATE EXTENSION dblink;

-- Fixed ids so the two players of a pair sort the same way every run.
CREATE FUNCTION pg_temp.uid(p_name text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(to_hex(('x' || substr(md5(p_name), 1, 8))::bit(32)::int), 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.player(p_name text, p_rating int) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.profiles (id, username, display_name, rating) VALUES (pg_temp.uid(p_name), p_name, p_name, p_rating);
  INSERT INTO public.user_stats (user_id) VALUES (pg_temp.uid(p_name))
$$;
-- Plays a match and returns "<change x> <change o> <rating x> <rating o>".
CREATE FUNCTION pg_temp.play(p_mode text, p_x text, p_o text, p_result text, p_cx int DEFAULT 0, p_co int DEFAULT 0) RETURNS text LANGUAGE plpgsql AS $$
DECLARE m public.matches;
BEGIN
  INSERT INTO public.matches (mode, player_x_id, player_o_id, player_x_name, player_o_name, result, total_moves,
                              duration_seconds, rating_change_x, rating_change_o, started_at, ended_at)
  VALUES (p_mode, pg_temp.uid(p_x), CASE WHEN p_o = '-' THEN NULL ELSE pg_temp.uid(p_o) END, p_x, p_o, p_result, 20, 60,
          p_cx, p_co, now(), now())
  RETURNING * INTO m;
  RETURN concat_ws(' ', m.rating_change_x, m.rating_change_o,
    (SELECT rating FROM public.profiles WHERE id = pg_temp.uid(p_x)),
    (SELECT rating FROM public.profiles WHERE id = pg_temp.uid(p_o)));
END $$;
CREATE FUNCTION pg_temp.r(p_name text) RETURNS int LANGUAGE sql AS
  $$ SELECT rating FROM public.profiles WHERE id = pg_temp.uid(p_name) $$;

-- Acceptance numbers.
SELECT pg_temp.player('a1', 1000), pg_temp.player('b1', 1000);
SELECT pg_temp.player('a2', 1000), pg_temp.player('b2', 1200);
SELECT pg_temp.player('a3', 1200), pg_temp.player('b3', 1000);
SELECT pg_temp.player('a4', 1000), pg_temp.player('b4', 1200);
SELECT pg_temp.player('a5', 1000), pg_temp.player('b5', 1000);
SELECT pg_temp.player('a6', 1000), pg_temp.player('b6', 1200);
SELECT pg_temp.player('a7', 1000), pg_temp.player('b7', 1200);
DO $$ BEGIN
  ASSERT pg_temp.play('online', 'a1', 'b1', 'x_wins') = '16 -16 1016 984', 'equal ratings, X wins';
  ASSERT pg_temp.play('online', 'a2', 'b2', 'x_wins') = '24 -24 1024 1176', '1000 beats 1200';
  ASSERT pg_temp.play('online', 'a3', 'b3', 'x_wins') = '8 -8 1208 992', '1200 beats 1000';
  ASSERT pg_temp.play('online', 'a4', 'b4', 'draw')   = '8 -8 1008 1192', 'draw 1000 vs 1200';
  ASSERT pg_temp.play('online', 'a5', 'b5', 'o_wins') = '-16 16 984 1016', 'equal ratings, O wins';
  ASSERT pg_temp.play('online', 'a6', 'b6', 'o_wins') = '-8 8 992 1208', '1200 (O) beats 1000 (X)';
  ASSERT pg_temp.play('online', 'a7', 'b7', 'x_wins') = '24 -24 1024 1176', 'the rating is stored on the profile';
  -- The profile moved by exactly what the match stored, in both directions.
  ASSERT (SELECT sum(rating_change_x + rating_change_o) FROM public.matches) = 0, 'points are conserved';
END $$;

-- A draw between equals changes nothing.
SELECT pg_temp.player('a8', 1000), pg_temp.player('b8', 1000);
DO $$ BEGIN ASSERT pg_temp.play('online', 'a8', 'b8', 'draw') = '0 0 1000 1000', 'equal draw'; END $$;

-- A win and a loss add up to K for the same pair of ratings.
DO $$
DECLARE i int; j int; dx int;
BEGIN
  FOR i IN 100..2600 BY 37 LOOP FOR j IN 100..2600 BY 41 LOOP
    dx := public._match_rating_delta(i, j, 'win');
    ASSERT dx BETWEEN 0 AND 32, format('win delta out of range %s vs %s', i, j);
    ASSERT public._match_rating_delta(i, j, 'loss') = dx - 32,
           format('loss delta %s vs %s', i, j);
    ASSERT public._match_rating_delta(i, j, 'draw') BETWEEN -16 AND 16, 'draw delta';
  END LOOP; END LOOP;
END $$;

-- Rating floor: the stored change is the one really applied; the opponent keeps the full gain.
SELECT pg_temp.player('a9', 105), pg_temp.player('b9', 105);
DO $$ BEGIN
  ASSERT pg_temp.play('online', 'a9', 'b9', 'x_wins') = '16 -5 121 100', 'floor: -5 stored, opponent +16';
  ASSERT pg_temp.r('a9') = 121 AND pg_temp.r('b9') = 100, 'floor applied to profiles';
END $$;
-- Already at the floor: no change at all for the loser.
SELECT pg_temp.player('a10', 100), pg_temp.player('b10', 100);
DO $$ BEGIN ASSERT pg_temp.play('online', 'a10', 'b10', 'o_wins') = '0 16 100 116', 'at the floor'; END $$;
-- Someone under the floor is never raised by a loss.
SELECT pg_temp.player('a11', 90), pg_temp.player('b11', 90);
DO $$ BEGIN ASSERT pg_temp.play('online', 'a11', 'b11', 'o_wins') = '0 16 90 106', 'below the floor'; END $$;

-- A change supplied by the client is ignored, rated or not.
SELECT pg_temp.player('a12', 1000), pg_temp.player('b12', 1200);
DO $$ BEGIN
  ASSERT pg_temp.play('online', 'a12', 'b12', 'x_wins', 500, -500) = '24 -24 1024 1176', 'client change on a rated match';
END $$;
SELECT pg_temp.player('a13', 1000), pg_temp.player('b13', 1000);
DO $$ BEGIN
  ASSERT pg_temp.play('online', 'a13', 'b13', 'draw', 500, 500) = '0 0 1000 1000', 'client change on an equal draw';
END $$;

-- Unrated matches stay at zero and move no rating, whatever the client sent.
SELECT pg_temp.player('u1', 1000), pg_temp.player('u2', 1000);
DO $$ BEGIN
  ASSERT pg_temp.play('local',  'u1', 'u2', 'x_wins', 500, -500) = '0 0 1000 1000', 'hot-seat';
  ASSERT pg_temp.play('ai',     'u1', '-',  'x_wins', 500, 500)  = '0 0 1000', 'AI';
  ASSERT pg_temp.play('online', 'u1', '-',  'x_wins', 500, 0)    = '0 0 1000', 'guest opponent';
  ASSERT pg_temp.play('online', 'u1', 'u1', 'x_wins', 500, 500)  = '0 0 1000 1000', 'same account on both sides';
  ASSERT pg_temp.play('online', 'u1', 'u2', 'abandoned', 500, 500) = '0 0 1000 1000', 'abandoned';
END $$;
-- A rating that cannot be read (no profile row) makes the match unverifiable.
ALTER TABLE public.matches DROP CONSTRAINT matches_player_o_id_fkey;
ALTER TABLE public.user_stats DROP CONSTRAINT user_stats_user_id_fkey;
DO $$ BEGIN
  ASSERT (SELECT pg_temp.play('online', 'u1', 'ghost', 'x_wins', 500, -500)) = '0 0 1000', 'unverifiable';
END $$;

-- Grants and security settings are kept.
DO $$ BEGIN
  ASSERT NOT EXISTS (
    SELECT FROM pg_proc p, unnest(ARRAY['anon', 'authenticated']) r
    WHERE p.proname IN ('_match_rating_delta', 'handle_match_rating_defaults', '_apply_match_to_player')
      AND has_function_privilege(r, p.oid, 'EXECUTE')
  ), 'internal functions are callable by clients';
  ASSERT (SELECT prosecdef AND proconfig = ARRAY['search_path=public'] FROM pg_proc WHERE proname = 'handle_match_rating_defaults'),
    'definer/search_path lost';
  ASSERT (SELECT bool_and(prosecdef AND proconfig = ARRAY['search_path=public']) FROM pg_proc WHERE proname = '_apply_match_to_player'),
    'definer/search_path lost on _apply_match_to_player';
  ASSERT (SELECT proconfig = ARRAY['search_path=public'] AND provolatile = 'i' FROM pg_proc WHERE proname = '_match_rating_delta'),
    'delta must stay immutable with a fixed search_path';
  ASSERT (SELECT count(*) FROM pg_proc WHERE proname = '_match_rating_delta') = 1, 'old delta function still around';
END $$;

-- ─── Simultaneous finishes, with real concurrent sessions ────────────────────
-- Session 1 (this one, over dblink) keeps its transaction open after inserting
-- a match; session 2 inserts another match of the same players and must wait for
-- the profile locks, then read the ratings session 1 left.
SELECT pg_temp.player('c1', 1000), pg_temp.player('c2', 1000), pg_temp.player('c3', 1000);
SELECT dblink_connect('s1', 'dbname=' || current_database() || ' user=postgres');
SELECT dblink_connect('s2', 'dbname=' || current_database() || ' user=postgres');
CREATE FUNCTION pg_temp.ins(p_x text, p_o text, p_result text) RETURNS text LANGUAGE sql AS $$
  SELECT format($f$INSERT INTO public.matches (mode, player_x_id, player_o_id, player_x_name, player_o_name, result, total_moves,
    duration_seconds, rating_change_x, rating_change_o, started_at, ended_at)
    VALUES ('online', %L, %L, 'x', 'o', %L, 20, 60, 0, 0, now(), now())$f$, pg_temp.uid(p_x), pg_temp.uid(p_o), p_result)
$$;

-- One player, two matches against different opponents, finishing at once.
SELECT dblink_exec('s1', 'BEGIN');
SELECT dblink_exec('s1', pg_temp.ins('c1', 'c2', 'x_wins'));
SELECT dblink_send_query('s2', pg_temp.ins('c1', 'c3', 'x_wins')) = 1 AS sent \gset
\if :sent
\else
  \echo 'could not send query'
  \quit 1
\endif
SELECT pg_sleep(1);
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query LIKE 'INSERT INTO public.matches%') = 1,
    'the second match should be waiting for the first';
END $$;
SELECT dblink_exec('s1', 'COMMIT');
SELECT * FROM dblink_get_result('s2') AS t(r text);
SELECT count(*) FROM dblink_get_result('s2') AS t(r text);
DO $$ BEGIN
  ASSERT pg_temp.r('c1') = 1000 + 16 + 15, 'both changes of c1 are in the rating: ' || pg_temp.r('c1');
  ASSERT pg_temp.r('c2') = 984 AND pg_temp.r('c3') = 985, 'opponents: ' || pg_temp.r('c2') || ' ' || pg_temp.r('c3');
  ASSERT (SELECT array_agg(rating_change_x ORDER BY rating_change_x DESC) FROM public.matches WHERE player_x_id = pg_temp.uid('c1'))
         = ARRAY[16, 15], 'the second match used the rating left by the first';
END $$;

-- Opposite order of the same pair at the same moment must not deadlock.
SELECT pg_temp.player('d1', 1000), pg_temp.player('d2', 1000);
SELECT dblink_exec('s1', 'BEGIN');
SELECT dblink_exec('s1', pg_temp.ins('d1', 'd2', 'x_wins'));
SELECT dblink_send_query('s2', pg_temp.ins('d2', 'd1', 'x_wins')) = 1 AS sent \gset
\if :sent
\else
  \echo 'could not send query'
  \quit 1
\endif
SELECT pg_sleep(1);
SELECT dblink_exec('s1', 'COMMIT');
SELECT * FROM dblink_get_result('s2') AS t(r text);
SELECT count(*) FROM dblink_get_result('s2') AS t(r text);
DO $$ BEGIN
  ASSERT pg_temp.r('d1') = 1000 + 16 - 17 AND pg_temp.r('d2') = 1000 - 16 + 17, 'swapped sides: ' || pg_temp.r('d1') || ' ' || pg_temp.r('d2');
  ASSERT (SELECT sum(rating_change_x + rating_change_o) FROM public.matches WHERE player_x_id IN (pg_temp.uid('d1'), pg_temp.uid('d2'))) = 0, 'points conserved';
END $$;
SELECT dblink_disconnect('s1'), dblink_disconnect('s2');
SELECT 'ALL ASSERTIONS PASSED';
