-- tournament_verification.test.sql — standalone test for
-- 20261218000002_tournament_verification.sql. Runs the real tournament
-- migrations over a stub of auth in a scratch database, so it never touches a
-- real project. Run:
--   docker run --rm -d --name verificationtest -e POSTGRES_PASSWORD=p \
--     -v $PWD/supabase:/supabase:ro -v $PWD/test-vectors:/test-vectors:ro postgres:16
--   docker exec verificationtest psql -U postgres -f /supabase/tests/tournament_verification.test.sql
--   docker rm -f verificationtest
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
\i /supabase/migrations/20260921000001_ai_models_registry.sql
\i /supabase/migrations/20260921000002_tournament_results.sql
\i /supabase/migrations/20260923000001_online_tournaments.sql
\i /supabase/migrations/20260923000002_ai_models_community_read.sql
\i /supabase/migrations/20260924000001_tournament_series.sql
\i /supabase/migrations/20260925000001_purge_black_box_models.sql
\i /supabase/migrations/20261218000001_model_retirement.sql
\i /supabase/migrations/20261218000002_tournament_verification.sql

-- ─── Fixtures: host a, entrants b and c, outsider d ──────────────────────────
CREATE FUNCTION pg_temp.u(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-0000-0000-00000000000' || p)::uuid $$;
CREATE FUNCTION pg_temp.entry(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-0000-0000-0000000000c' || translate(p, 'abc', '123'))::uuid $$;
CREATE FUNCTION pg_temp.t() RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT '00000000-0000-0000-0000-0000000000e1'::uuid $$;
CREATE FUNCTION pg_temp.become(p text) RETURNS void LANGUAGE sql AS $$ SELECT set_config('test.uid', pg_temp.u(p)::text, false) $$;
INSERT INTO auth.users SELECT pg_temp.u(x) FROM unnest(ARRAY['a', 'b', 'c', 'd']) x;
INSERT INTO public.ai_models (creator_user_id, model_hash, name, ir_json)
  SELECT pg_temp.u(x), repeat(x, 64), upper(x), '{}' FROM unnest(ARRAY['a', 'b', 'c']) x;
INSERT INTO public.online_tournaments (id, title, host_id, max_participants, is_public, status, started_at)
  VALUES (pg_temp.t(), 'Cup', pg_temp.u('a'), 4, true, 'in_progress', now() - interval '1 hour');
INSERT INTO public.tournament_participants (participant_id, tournament_id, user_id, model_hash, model_name, signed_by, registered_at)
  SELECT pg_temp.entry(x), pg_temp.t(), pg_temp.u(x), repeat(x, 64), upper(x), '{}', now() - interval '2 hours' + (n || ' minutes')::interval
  FROM unnest(ARRAY['a', 'b', 'c']) WITH ORDINALITY AS e(x, n);

-- What an honest client sends. X's owner reports unless p_by says otherwise.
CREATE FUNCTION pg_temp.report(p_x text, p_o text, p_i integer, p_winner text, p_log jsonb DEFAULT '[{"sb":4,"cell":4}]',
                               p_timed_out boolean DEFAULT false, p_by text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.become(coalesce(p_by, p_x));
  RETURN (public.report_tournament_match(pg_temp.t(), pg_temp.entry(p_x), pg_temp.entry(p_o), repeat(p_x, 64), repeat(p_o, 64), p_winner, p_log, p_i,
    public._tournament_game_seed(pg_temp.t(), pg_temp.entry(p_x), pg_temp.entry(p_o), p_i), 1,
    public._tournament_game_hash(p_winner, p_log), p_timed_out) ->> 'match_id')::uuid;
END $$;
-- The resulting status, or the error code.
CREATE FUNCTION pg_temp.verify(p_by text, p_match uuid, p_winner text, p_log jsonb DEFAULT '[{"sb":4,"cell":4}]') RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.become(p_by);
  RETURN public.submit_game_verification(p_match, p_winner, p_log, 1) ->> 'verification_status';
EXCEPTION WHEN raise_exception THEN RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.code(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p_sql; RETURN 'OK'; EXCEPTION WHEN raise_exception THEN RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.record(p text) RETURNS text LANGUAGE sql AS $$
  SELECT wins || '-' || losses || '-' || draws FROM public.tournament_participants WHERE participant_id = pg_temp.entry(p) $$;
-- The absence timeout (5 minutes) passes for one game.
CREATE FUNCTION pg_temp.age(p_match uuid) RETURNS void LANGUAGE sql AS $$
  UPDATE public.tournament_matches SET created_at = created_at - interval '6 minutes' WHERE match_id = p_match $$;

-- ─── The hash and the seed are the ones the clients compute ──────────────────
\set vectors `cat /test-vectors/move-hash.json`
CREATE TEMP TABLE hash_vectors AS SELECT c FROM jsonb_array_elements((:'vectors')::jsonb -> 'cases') c;
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM hash_vectors) >= 4, 'vectors loaded';
  ASSERT NOT EXISTS (SELECT 1 FROM hash_vectors WHERE public._tournament_game_hash(c ->> 'winner', c -> 'moves') IS DISTINCT FROM c ->> 'hash'), 'move hash';
  -- Same constant in apps/desktop/src/utils/__tests__/onlineVerification.test.ts.
  ASSERT public._tournament_game_seed(pg_temp.t(), pg_temp.entry('a'), pg_temp.entry('b'), 0) = 2249180821461589, 'seed';
END $$;

DO $$
DECLARE
  m uuid;
  v_call text := $q$SELECT public.report_tournament_match(pg_temp.t(), pg_temp.entry('a'), pg_temp.entry('b'), repeat('a', 64), repeat('b', 64), 'X', '[]', 0%s)$q$;
BEGIN
  PERFORM pg_temp.become('a');
  ASSERT pg_temp.code(format(v_call, '')) = 'INVALID_REPORT', 'an outdated client cannot skip verification';
  ASSERT pg_temp.code(format(v_call, $q$, 7, 1, public._tournament_game_hash('X', '[]')$q$)) = 'INVALID_REPORT', 'a chosen seed is rejected';
  ASSERT pg_temp.code(format(v_call, $q$, 2249180821461589, 1, public._tournament_game_hash('O', '[]')$q$)) = 'INVALID_REPORT', 'the hash must match the report';

  -- Honest game: counts as soon as the opponent confirms it.
  m := pg_temp.report('a', 'b', 0, 'X');
  ASSERT pg_temp.record('a') = '0-0-0', 'a fresh unverified game does not count yet';
  ASSERT pg_temp.verify('a', m, 'X') = 'NOT_AUTHORIZED_VERIFIER', 'nobody verifies their own report';
  ASSERT pg_temp.verify('d', m, 'X') = 'NOT_AUTHORIZED_VERIFIER', 'an outsider cannot verify';
  ASSERT pg_temp.verify('c', m, 'X') = 'NOT_AUTHORIZED_VERIFIER', 'a third entrant cannot verify before the timeout';
  ASSERT pg_temp.verify('b', m, 'X') = 'verified', 'honest game';
  ASSERT pg_temp.record('a') = '1-0-0' AND pg_temp.record('b') = '0-1-0', 'verified game counts';
  ASSERT pg_temp.verify('b', m, 'O') = 'verified', 'a settled game does not change';

  -- Tampered result: b claims a win its moves do not produce; a replays it.
  m := pg_temp.report('b', 'a', 1, 'X');
  ASSERT pg_temp.verify('a', m, 'O') = 'disputed', 'tampered game is disputed';
  PERFORM pg_temp.age(m); PERFORM public.settle_online_tournament(pg_temp.t());
  ASSERT pg_temp.record('a') = '1-0-0' AND pg_temp.record('b') = '0-1-0', 'a disputed game never counts';
  ASSERT pg_temp.verify('a', m, 'O') = 'disputed', 'one account cannot settle its own dispute';
  ASSERT pg_temp.verify('b', m, 'X') = 'NOT_AUTHORIZED_VERIFIER', 'nor can the reporter';
  ASSERT pg_temp.verify('c', m, 'draw') = 'disputed', 'a third, different replay settles nothing';
  ASSERT pg_temp.verify('c', m, 'O') = 'verified', 'host involved: another entrant settles it';
  ASSERT (SELECT winner FROM public.tournament_matches WHERE match_id = m) = 'O', 'the replayed result replaces the false one';
  ASSERT pg_temp.record('a') = '2-0-0' AND pg_temp.record('b') = '0-2-0', 'settled game counts';

  -- A false dispute between others is settled by the host in favour of the report.
  m := pg_temp.report('b', 'c', 0, 'X');
  ASSERT pg_temp.verify('c', m, 'O') = 'disputed', 'false dispute';
  ASSERT pg_temp.verify('a', m, 'X') = 'verified', 'the host settles it';
  ASSERT pg_temp.record('b') = '1-2-0', 'the honest report stands';

  -- Absent opponent: the host may verify, but only after the timeout.
  m := pg_temp.report('b', 'c', 2, 'O');
  ASSERT pg_temp.verify('a', m, 'O') = 'NOT_AUTHORIZED_VERIFIER', 'early substitute rejected';
  PERFORM pg_temp.age(m);
  ASSERT pg_temp.verify('a', m, 'O') = 'NOT_AUTHORIZED_VERIFIER', 'c verified a game just now: not absent';
  UPDATE public.tournament_matches SET verified_at = now() - interval '6 minutes' WHERE verified_by = pg_temp.u('c');
  ASSERT pg_temp.verify('a', m, 'O') = 'verified', 'the host verifies for the absent opponent';
  ASSERT pg_temp.record('c') = '1-1-0', 'the absent participant keeps the win of their agent';

  -- The host reported it: another entrant may, the host may not.
  m := pg_temp.report('a', 'c', 0, 'X');
  ASSERT pg_temp.verify('b', m, 'X') = 'NOT_AUTHORIZED_VERIFIER', 'early substitute for the host rejected';
  PERFORM pg_temp.age(m);
  ASSERT pg_temp.verify('a', m, 'X') = 'NOT_AUTHORIZED_VERIFIER', 'the host cannot verify its own report';
  ASSERT pg_temp.verify('b', m, 'X') = 'verified', 'another entrant verifies for the host';

  -- Host takeover of absent c's game against b: b verifies it.
  m := pg_temp.report('c', 'b', 1, 'X', p_by => 'a');
  ASSERT pg_temp.verify('b', m, 'X') = 'verified', 'takeover game verified by the opponent';
  ASSERT pg_temp.record('c') = '2-2-0', 'the absent participant does not lose the game';

  -- Nobody available: counts as reported after the timeout, and can be verified later.
  m := pg_temp.report('a', 'c', 2, 'draw');
  PERFORM pg_temp.age(m); PERFORM public.settle_online_tournament(pg_temp.t());
  ASSERT pg_temp.record('a') = '3-0-1', 'unverified game counts after the timeout';
  ASSERT (SELECT verification_status FROM public.tournament_matches WHERE match_id = m) = 'unverified', 'and stays marked';
  ASSERT pg_temp.verify('c', m, 'draw') = 'verified', 'late verification';

  -- A move cut by the time limit.
  m := pg_temp.report('a', 'c', 4, 'draw', p_timed_out => true);
  ASSERT pg_temp.record('a') = '3-0-2', 'unverifiable game counts';
  ASSERT pg_temp.verify('c', m, 'X') = 'unverifiable', 'and cannot be disputed';
END $$;

-- ─── Completion ──────────────────────────────────────────────────────────────
DO $$
DECLARE
  r record;
  m uuid;
BEGIN
  -- Every remaining game but b-c 8, as unverifiable draws.
  FOR r IN
    SELECT CASE WHEN i % 2 = 0 THEN p.a ELSE p.b END AS x, CASE WHEN i % 2 = 0 THEN p.b ELSE p.a END AS o, i
    FROM (VALUES ('a', 'b'), ('a', 'c'), ('b', 'c')) AS p(a, b), generate_series(0, 9) AS i
  LOOP
    CONTINUE WHEN (r.x = 'b' AND r.o = 'c' AND r.i = 8) OR EXISTS (
      SELECT 1 FROM public.tournament_matches WHERE player_x_id = pg_temp.entry(r.x) AND player_o_id = pg_temp.entry(r.o) AND game_index = r.i);
    PERFORM pg_temp.report(r.x, r.o, r.i, 'draw', p_timed_out => true);
  END LOOP;
  ASSERT (SELECT count(*) FROM public.tournament_matches) = 29, 'one game left';

  m := pg_temp.report('b', 'c', 8, 'X');
  ASSERT NOT public.settle_online_tournament(pg_temp.t()), 'a game inside its timeout holds the end';
  PERFORM pg_temp.age(m);
  ASSERT public.settle_online_tournament(pg_temp.t()), 'the timeout ends: completed';
  ASSERT (SELECT champion_participant_id FROM public.online_tournaments) = pg_temp.entry('a'), 'champion';

  -- A late verification after the end still corrects the totals.
  ASSERT pg_temp.record('b') = '2-4-14', pg_temp.record('b');
  ASSERT pg_temp.verify('c', m, 'O') = 'disputed', 'late dispute';
  ASSERT pg_temp.record('b') = '1-4-14', 'the disputed game no longer counts';
  ASSERT (SELECT status FROM public.online_tournaments) = 'completed', 'still completed';
END $$;
SELECT 'ALL ASSERTIONS PASSED';
