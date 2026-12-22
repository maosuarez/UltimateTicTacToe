-- ephemeral_guests.test.sql — standalone, same way of running as rated_private_rooms.test.sql.
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
CREATE SCHEMA auth; CREATE SCHEMA extensions;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, encrypted_password text, raw_user_meta_data jsonb, is_anonymous boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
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

CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
\i /s/migrations/20261221000001_ephemeral_guests.sql

-- A: account. 1: guest signing out. 2: expired guest. 3: fresh guest.
INSERT INTO auth.users (id, is_anonymous, created_at) VALUES
  ('00000000-0000-0000-0000-00000000000a', false, now() - interval '9 days'),
  ('00000000-0000-0000-0000-000000000001', true, now()),
  ('00000000-0000-0000-0000-000000000002', true, now() - interval '25 hours'),
  ('00000000-0000-0000-0000-000000000003', true, now());
INSERT INTO public.profiles (id, username, display_name) SELECT id, right(id::text, 1), 'n' FROM auth.users;
INSERT INTO public.matches (mode, player_x_id, player_o_id, player_x_name, player_o_name, result, total_moves, duration_seconds, started_at, ended_at) VALUES
  ('online', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 'A', 'G1', 'x_wins', 9, 9, now(), now()),
  ('online', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'G1', 'G2', 'x_wins', 9, 9, now(), now());

DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.profiles WHERE is_guest) = 3, 'guests flagged';
  UPDATE public.profiles SET is_guest = false WHERE is_guest;
  ASSERT (SELECT count(*) FROM public.profiles WHERE is_guest) = 3, 'flag cannot be cleared by a client';
END $$;

SELECT set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
SELECT public.delete_guest_account();
DO $$ BEGIN ASSERT (SELECT count(*) FROM auth.users) = 4, 'an account is never deleted'; END $$;

SELECT set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);
SELECT public.delete_guest_account();
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.profiles) = 3, 'guest deleted with its profile';
  ASSERT (SELECT count(*) FROM public.matches) = 1, 'guest-only match removed';
  ASSERT (SELECT player_o_id IS NULL AND player_o_name = 'G1' FROM public.matches), 'account keeps its history';
  ASSERT public.purge_expired_guests() = 1, 'only the expired guest';
  ASSERT (SELECT count(*) FROM auth.users) = 2, 'account and fresh guest remain';
  UPDATE auth.users SET is_anonymous = false WHERE id = '00000000-0000-0000-0000-000000000003';
  ASSERT (SELECT count(*) FROM public.profiles WHERE is_guest) = 0, 'linked guest is an account';
END $$;
SELECT 'ephemeral guests: OK';
