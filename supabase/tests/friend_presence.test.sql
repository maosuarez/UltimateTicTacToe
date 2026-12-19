-- friend_presence.test.sql — standalone test for
-- 20261218000005_friend_presence.sql. Builds a minimal stub of the schema in a
-- scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name uttt-presence -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-presence psql -U postgres -f /s/tests/friend_presence.test.sql; docker rm -f uttt-presence
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated;
CREATE SCHEMA auth; CREATE SCHEMA realtime;
GRANT USAGE ON SCHEMA auth, realtime TO anon, authenticated;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('realtime.topic', true) $$;
CREATE TABLE realtime.messages (topic text NOT NULL, extension text NOT NULL);
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON realtime.messages TO authenticated;
CREATE TABLE public.profiles (id uuid PRIMARY KEY);
\i /s/migrations/20260525000003_friendships.sql
GRANT ALL ON public.friendships TO anon, authenticated;
\i /s/migrations/20261218000005_friend_presence.sql
-- Applying it twice is harmless.
\i /s/migrations/20261218000005_friend_presence.sql

CREATE FUNCTION pg_temp.id(n text) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
INSERT INTO auth.users SELECT pg_temp.id(n) FROM unnest(ARRAY['a','b','c','d']) n;
INSERT INTO public.profiles SELECT id FROM auth.users;
-- Ana (a) is friends with Beto (b); Caro (c) sent her a request; Dani (d) is a stranger.
INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES
  (pg_temp.id('a'), pg_temp.id('b'), 'accepted'), (pg_temp.id('c'), pg_temp.id('a'), 'pending');
INSERT INTO realtime.messages VALUES ('any', 'presence');

-- The way Realtime asks: as the user, with the topic in a setting.
CREATE FUNCTION pg_temp.as_user(n text, topic_owner text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('test.uid', pg_temp.id(n)::text, false), set_config('realtime.topic', 'presence:user:' || pg_temp.id(topic_owner), false)
$$;
CREATE FUNCTION pg_temp.reads(n text, topic_owner text) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE ok boolean;
BEGIN
  PERFORM pg_temp.as_user(n, topic_owner);
  SET LOCAL ROLE authenticated; SELECT EXISTS (SELECT FROM realtime.messages) INTO ok; RESET ROLE;
  RETURN ok;
END $$;
CREATE FUNCTION pg_temp.denied(n text, topic_owner text, statement text) RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.as_user(n, topic_owner);
  SET LOCAL ROLE authenticated;
  BEGIN EXECUTE statement; EXCEPTION WHEN insufficient_privilege THEN RESET ROLE; RETURN true; END;
  RESET ROLE; RETURN false;
END $$;

DO $$ DECLARE publish text := $q$INSERT INTO realtime.messages VALUES ('x', 'presence')$q$; BEGIN
  ASSERT pg_temp.reads('a', 'a'), 'owner reads';
  ASSERT pg_temp.reads('b', 'a') AND pg_temp.reads('a', 'b'), 'friends read each other';
  ASSERT NOT pg_temp.reads('c', 'a') AND NOT pg_temp.reads('a', 'c'), 'a pending request reads nothing';
  ASSERT NOT pg_temp.reads('d', 'a'), 'a stranger reads nothing';
  ASSERT NOT pg_temp.denied('a', 'a', publish), 'owner publishes';
  ASSERT pg_temp.denied('b', 'a', publish), 'a friend cannot publish for the owner';
  ASSERT pg_temp.denied('a', 'a', $q$INSERT INTO realtime.messages VALUES ('x', 'broadcast')$q$), 'nobody broadcasts';
END $$;

-- Friendship needs the consent of the addressee.
DO $$ BEGIN
  ASSERT pg_temp.denied('d', 'a', format('INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES (%L, %L, ''accepted'')', pg_temp.id('d'), pg_temp.id('a'))), 'no friendship without a request';
  ASSERT NOT pg_temp.denied('d', 'a', format('INSERT INTO public.friendships (requester_id, addressee_id) VALUES (%L, %L)', pg_temp.id('d'), pg_temp.id('a'))), 'a request can be sent';
  PERFORM pg_temp.denied('d', 'a', 'UPDATE public.friendships SET status = ''accepted''');
  ASSERT NOT pg_temp.reads('d', 'a'), 'the sender cannot accept their own request';
  ASSERT pg_temp.denied('a', 'a', format('UPDATE public.friendships SET requester_id = %L', pg_temp.id('b'))), 'a row cannot be pointed at someone else';
  ASSERT NOT pg_temp.denied('a', 'a', format('UPDATE public.friendships SET status = ''accepted'' WHERE requester_id = %L', pg_temp.id('c')));
  ASSERT pg_temp.reads('c', 'a'), 'accepted by the addressee';
END $$;

-- Either side can end it.
DO $$ BEGIN
  PERFORM pg_temp.denied('b', 'a', format('DELETE FROM public.friendships WHERE requester_id = %L AND addressee_id = %L', pg_temp.id('a'), pg_temp.id('b')));
  ASSERT NOT pg_temp.reads('b', 'a') AND NOT pg_temp.reads('a', 'b'), 'removed friends read nothing';
END $$;
\echo friend_presence: ok
