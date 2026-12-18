-- model_retirement.test.sql — standalone test for 20261218000001_model_retirement.sql.
-- Runs the real registry and tournament migrations over a stub of auth in a
-- scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name retirementtest -e POSTGRES_PASSWORD=p \
--     -v $PWD/supabase:/supabase:ro postgres:16
--   docker exec retirementtest psql -U postgres -f /supabase/tests/model_retirement.test.sql
--   docker rm -f retirementtest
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

-- Two accounts, one model each, registered BEFORE the migration.
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
CREATE FUNCTION pg_temp.ir(p_user text, p_name text, p_type text) RETURNS text LANGUAGE sql AS $$
  SELECT format('{"version":1,"name":"%s","signed_by":{"user_id":"%s","display_name":"U"},"root":"r","nodes":[{"id":"r","type":"%s"}],"edges":[]}', p_name, p_user, p_type)
$$;
-- The error code a statement raises, or 'OK'.
CREATE FUNCTION pg_temp.code(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p_sql; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;

SET test.uid = '00000000-0000-0000-0000-00000000000b';
SELECT public.register_ai_model(pg_temp.ir('00000000-0000-0000-0000-00000000000b', 'Beta', 'random_move'), 'Beta');
SET test.uid = '00000000-0000-0000-0000-00000000000a';
SELECT public.register_ai_model(pg_temp.ir('00000000-0000-0000-0000-00000000000a', 'Alpha', 'random_move'), 'Alpha');

INSERT INTO public.tournament_results (tournament_id, submitted_by, total_matches)
  VALUES ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000b', 2);
INSERT INTO public.tournament_standings
  SELECT '00000000-0000-0000-0000-0000000000f1', model_hash, creator_user_id, name, 1, 1, 0 FROM public.ai_models;
INSERT INTO public.online_tournaments (id, title, host_id, max_participants, is_public)
  VALUES ('00000000-0000-0000-0000-0000000000e1', 'Past', '00000000-0000-0000-0000-00000000000b', 4, true),
         ('00000000-0000-0000-0000-0000000000e2', 'Next', '00000000-0000-0000-0000-00000000000b', 4, true);
INSERT INTO public.tournament_participants (tournament_id, user_id, model_hash, model_name, signed_by)
  SELECT '00000000-0000-0000-0000-0000000000e1', creator_user_id, model_hash, name, '{}' FROM public.ai_models;

\i /supabase/migrations/20261218000001_model_retirement.sql

DO $$
DECLARE v_alpha text := (SELECT model_hash FROM public.ai_models WHERE name = 'Alpha');
BEGIN
  ASSERT (SELECT count(*) FROM public.ai_models WHERE status = 'active' AND retired_reason IS NULL) = 2, 'existing models stay active';
  ASSERT pg_temp.code($q$UPDATE public.ai_models SET status = 'retired' WHERE name = 'Alpha'$q$) LIKE '%ai_models_retired_reason%', 'a reason is required';

  -- An active model can still be registered again and enter a tournament.
  ASSERT pg_temp.code(format('SELECT public.register_ai_model(%L, %L)', pg_temp.ir('00000000-0000-0000-0000-00000000000a', 'Alpha', 'random_move'), 'Alpha')) = 'OK', 're-register active';

  UPDATE public.ai_models SET status = 'retired', retired_reason = 'uses removed block minimax' WHERE name = 'Alpha';
  ASSERT (SELECT count(*) FROM public.tournament_standings WHERE model_hash = v_alpha) = 1, 'standings kept';
  ASSERT (SELECT count(*) FROM public.tournament_participants WHERE model_hash = v_alpha) = 1, 'participants kept';

  ASSERT pg_temp.code(format('SELECT public.register_ai_model(%L, %L)', pg_temp.ir('00000000-0000-0000-0000-00000000000a', 'Alpha', 'random_move'), 'Alpha')) = 'MODEL_RETIRED', 'retired cannot register';
  ASSERT pg_temp.code(format('SELECT public.join_online_tournament(%L, %L)', '00000000-0000-0000-0000-0000000000e2', v_alpha)) = 'MODEL_RETIRED', 'retired cannot enter';
  ASSERT pg_temp.code(format('SELECT public.register_ai_model(%L, %L)', pg_temp.ir('00000000-0000-0000-0000-00000000000a', 'Old', 'win_or_block'), 'Old')) = 'UNSUPPORTED_BLOCK', 'removed kind refused';
  ASSERT (SELECT count(*) FROM public.ai_models) = 2, 'a refused registration creates no row';

  -- The purge that motivated this change is now refused.
  ASSERT pg_temp.code('DELETE FROM public.ai_models') LIKE '%violates foreign key constraint%', 'deleting a model with history is refused';

  -- Deleting the ACCOUNT still removes everything attributed to it, and only that.
  DELETE FROM auth.users WHERE id = '00000000-0000-0000-0000-00000000000a';
  ASSERT (SELECT count(*) FROM public.ai_models WHERE name = 'Alpha') = 0, 'account deletion removes its models';
  ASSERT (SELECT count(*) FROM public.tournament_standings) = 1, 'account deletion removes only its standings';
  ASSERT (SELECT count(*) FROM public.tournament_participants) = 1, 'account deletion removes only its entries';
END $$;

-- An active model can enter (Beta, the host's own).
SET test.uid = '00000000-0000-0000-0000-00000000000b';
SELECT public.join_online_tournament('00000000-0000-0000-0000-0000000000e2', (SELECT model_hash FROM public.ai_models WHERE name = 'Beta')) IS NOT NULL AS active_model_enters;
SELECT 'ALL ASSERTIONS PASSED';
