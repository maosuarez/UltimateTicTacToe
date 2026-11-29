-- oauth_profile_provisioning.test.sql — standalone test for handle_new_user
-- (20261128000001_oauth_profile_provisioning.sql). Builds a minimal stub of
-- auth.users/profiles/user_stats in a scratch database, so it never touches a
-- real project. Run:
--   docker run --rm -d --name oauthtest -e POSTGRES_PASSWORD=p \
--     -v $PWD/supabase/migrations/20261128000001_oauth_profile_provisioning.sql:/mig.sql:ro \
--     -v $PWD/supabase/tests/oauth_profile_provisioning.test.sql:/t.sql:ro postgres:16
--   docker exec oauthtest psql -U postgres -f /t.sql; docker rm -f oauthtest
\set ON_ERROR_STOP on
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text, raw_user_meta_data jsonb, is_anonymous boolean DEFAULT false);
CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id), username text UNIQUE NOT NULL, display_name text NOT NULL, avatar_url text);
CREATE TABLE public.user_stats (user_id uuid PRIMARY KEY);
\i /mig.sql
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
-- GitHub
INSERT INTO auth.users (email, raw_user_meta_data) VALUES ('o@x.com', '{"user_name":"octocat","preferred_username":"octocat","name":"The Octocat","avatar_url":"https://avatars.githubusercontent.com/u/1"}');
-- Google
INSERT INTO auth.users (email, raw_user_meta_data) VALUES ('mao.s@gmail.com', '{"name":"Mao Suárez","full_name":"Mao Suárez","picture":"https://lh3.googleusercontent.com/a/x"}');
-- Colliding handle
INSERT INTO auth.users (email, raw_user_meta_data) VALUES ('o2@x.com', '{"user_name":"octocat"}');
-- Invalid chars / too long
INSERT INTO auth.users (email, raw_user_meta_data) VALUES ('z@x.com', '{"user_name":"9-weird.handle-with-a-very-long-name"}');
-- NULL email (GitHub hidden email)
INSERT INTO auth.users (email, raw_user_meta_data) VALUES (NULL, '{"user_name":"no-email-dev"}');
-- Anonymous
INSERT INTO auth.users (email, raw_user_meta_data, is_anonymous) VALUES (NULL, '{}', true);
-- Email sign-up form (regression)
INSERT INTO auth.users (email, raw_user_meta_data) VALUES ('maosuarezbarrer@gmail.com', '{"username":"maosuarez"}');
-- Long colliding handle -> suffix still <= 20
INSERT INTO auth.users (email, raw_user_meta_data) VALUES ('l1@x.com', '{"user_name":"abcdefghijklmnopqrstuvwxyz"}');
INSERT INTO auth.users (email, raw_user_meta_data) VALUES ('l2@x.com', '{"user_name":"abcdefghijklmnopqrstuvwxyz"}');
SELECT u.email, p.username, p.display_name, char_length(p.username) len, p.avatar_url, (s.user_id IS NOT NULL) has_stats
FROM auth.users u JOIN public.profiles p ON p.id=u.id LEFT JOIN public.user_stats s ON s.user_id=u.id ORDER BY u.ctid;
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.profiles WHERE username !~ '^[A-Za-z][A-Za-z0-9_]{2,19}$') = 0, 'invalid username produced';
  ASSERT (SELECT username FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE u.email='o@x.com') = 'octocat', 'github handle';
  ASSERT (SELECT username FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE u.email='mao.s@gmail.com') = 'Mao_Suarez', 'google name';
  ASSERT (SELECT avatar_url FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE u.email='mao.s@gmail.com') LIKE 'https://lh3.%', 'google picture';
  ASSERT (SELECT username FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE u.email='o2@x.com') ~ '^octocat_[0-9]{4}$', 'collision suffix';
  ASSERT (SELECT username FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE u.email='maosuarezbarrer@gmail.com') = 'maosuarez', 'email signup regression';
  ASSERT (SELECT count(*) FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE u.is_anonymous AND p.username ~ '^Guest_[A-Z0-9]{6}$') = 1, 'anonymous guest';
  ASSERT (SELECT count(*) FROM public.profiles WHERE char_length(username) > 20) = 0, 'length';
  ASSERT (SELECT count(*) FROM public.user_stats) = (SELECT count(*) FROM auth.users), 'missing stats';
END $$;
SELECT 'ALL ASSERTIONS PASSED';
