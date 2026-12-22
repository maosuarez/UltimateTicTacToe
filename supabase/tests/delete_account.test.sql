-- delete_account.test.sql — standalone test for 20261222042137_delete_account.sql
-- in a scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name uttt-delete -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-delete psql -U postgres -f /s/tests/delete_account.test.sql; docker rm -f uttt-delete
\ir ephemeral_guests.test.sql
\i /s/migrations/20260921000001_ai_models_registry.sql
\i /s/migrations/20260921000002_tournament_results.sql
\i /s/migrations/20260923000001_online_tournaments.sql
\i /s/migrations/20261222042137_delete_account.sql

-- d: deletes the account. a: its opponent, who stays (see ephemeral_guests).
CREATE FUNCTION pg_temp.u(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-0000-0000-00000000000' || p)::uuid $$;
CREATE FUNCTION pg_temp.code() RETURNS text LANGUAGE plpgsql AS $$
BEGIN PERFORM public.delete_my_account(); RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
DELETE FROM public.matches;
INSERT INTO auth.users (id) VALUES (pg_temp.u('d'));
INSERT INTO public.profiles (id, username, display_name) VALUES (pg_temp.u('d'), 'Dana', 'Dana');
INSERT INTO public.username_login_failures (username_key) VALUES ('dana'), ('other');
INSERT INTO public.matches (mode, player_x_id, player_o_id, player_x_name, player_o_name, result, total_moves, duration_seconds, started_at, ended_at) VALUES
  ('online', pg_temp.u('d'), pg_temp.u('a'), 'Dana', 'A', 'x_wins', 9, 9, now(), now()),
  ('online', pg_temp.u('a'), pg_temp.u('d'), 'A', 'Dana', 'x_wins', 9, 9, now(), now()),
  ('local', pg_temp.u('d'), NULL, 'Dana', 'Friend', 'x_wins', 9, 9, now(), now());
INSERT INTO public.ai_models (creator_user_id, model_hash, name, ir_json)
  SELECT pg_temp.u(x), repeat(x, 64), x, '{}' FROM unnest(ARRAY['a', 'd']) x;
INSERT INTO public.online_tournaments (id, title, host_id, max_participants, is_public) VALUES
  ('00000000-0000-0000-0000-0000000000e1', 'By A', pg_temp.u('a'), 4, true),
  ('00000000-0000-0000-0000-0000000000e2', 'By D', pg_temp.u('d'), 4, true);
INSERT INTO public.tournament_participants (tournament_id, user_id, model_hash, model_name, signed_by)
  SELECT t.id, pg_temp.u(x), repeat(x, 64), x, '{}' FROM public.online_tournaments t, unnest(ARRAY['a', 'd']) x;
INSERT INTO public.tournament_results (tournament_id, submitted_by, total_matches) VALUES ('00000000-0000-0000-0000-0000000000f1', pg_temp.u('a'), 2);
INSERT INTO public.tournament_standings SELECT '00000000-0000-0000-0000-0000000000f1', model_hash, creator_user_id, name, 1, 0, 0 FROM public.ai_models;
INSERT INTO public.active_matches (player_x_id, player_o_id, player_x_name, player_o_name, time_remaining_x, time_remaining_o, base_seconds) VALUES (pg_temp.u('a'), pg_temp.u('d'), 'A', 'Dana', 300, 300, 300);

SELECT set_config('test.uid', pg_temp.u('d')::text, false);
DO $$ BEGIN
  ASSERT NOT has_function_privilege('anon', 'public.delete_my_account()', 'EXECUTE'), 'anon cannot call it';
  ASSERT has_function_privilege('authenticated', 'public.delete_my_account()', 'EXECUTE'), 'a signed-in player can';
  ASSERT pg_temp.code() = 'AM001', 'blocked during a match';
  ASSERT (SELECT count(*) FROM public.matches) = 3, 'a blocked deletion changes nothing';
  UPDATE public.active_matches SET started_at = now() - interval '25 hours';
  ASSERT pg_temp.code() = 'OK', 'an abandoned match does not block';
  ASSERT NOT EXISTS (SELECT 1 FROM auth.users WHERE id = pg_temp.u('d')), 'user deleted';
  ASSERT NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = pg_temp.u('d')), 'profile deleted';
  ASSERT EXISTS (SELECT 1 FROM public.profiles WHERE id = pg_temp.u('a')), 'opponent kept';
  ASSERT (SELECT count(*) FROM public.matches) = 2, 'own match deleted, shared ones kept';
  ASSERT NOT EXISTS (SELECT 1 FROM public.matches WHERE 'Dana' IN (player_x_name, player_o_name)), 'name removed';
  ASSERT (SELECT count(*) FROM public.matches WHERE 'Deleted player' IN (player_x_name, player_o_name)) = 2, 'placeholder name';
  ASSERT (SELECT array_agg(username_key) FROM public.username_login_failures) = ARRAY['other'], 'login failures removed';
  ASSERT (SELECT array_agg(title) FROM public.online_tournaments) = ARRAY['By A'], 'only own tournaments deleted';
  ASSERT (SELECT count(*) FROM public.tournament_participants) = 1, 'own entries deleted';
  ASSERT (SELECT count(*) FROM public.tournament_standings) = 1, 'own standings deleted';
  ASSERT (SELECT count(*) FROM public.ai_models) = 1, 'own models deleted';
END $$;
SELECT set_config('test.uid', NULL, false);
SELECT 'delete account: OK';
