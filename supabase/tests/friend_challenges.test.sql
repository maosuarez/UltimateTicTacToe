-- friend_challenges.test.sql — standalone test for
-- 20261223235745_friend_challenges.sql. Builds a minimal stub of the schema in a
-- scratch database, so it never touches a real project. Run:
--   docker run --rm -d --name uttt-challenges -e POSTGRES_PASSWORD=p -v $PWD/supabase:/s:ro postgres:16
--   docker exec uttt-challenges psql -U postgres -f /s/tests/friend_challenges.test.sql; docker rm -f uttt-challenges
\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE TABLE public.profiles (id uuid PRIMARY KEY, username text, avatar_url text, rating integer NOT NULL DEFAULT 1000);
CREATE PUBLICATION supabase_realtime;
\i /s/migrations/20260525000003_friendships.sql
\i /s/migrations/20261223235745_friend_challenges.sql
-- Applying it twice is harmless.
\i /s/migrations/20261223235745_friend_challenges.sql

CREATE FUNCTION pg_temp.id(n text) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
INSERT INTO auth.users SELECT pg_temp.id(n) FROM unnest(ARRAY['a','b','c','d']) n;
INSERT INTO public.profiles (id, username) SELECT pg_temp.id(n), n FROM unnest(ARRAY['a','b','c','d']) n;
-- Ana (a) is friends with Beto (b) and Dani (d); Caro (c) only sent her a request.
INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES
  (pg_temp.id('a'), pg_temp.id('b'), 'accepted'), (pg_temp.id('d'), pg_temp.id('a'), 'accepted'), (pg_temp.id('c'), pg_temp.id('a'), 'pending');

-- Runs a statement as a user and gives its value, or the error it raised.
CREATE FUNCTION pg_temp.run(n text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v text;
BEGIN
  PERFORM set_config('test.uid', pg_temp.id(n)::text, false);
  SET LOCAL ROLE authenticated;
  BEGIN EXECUTE q INTO v; EXCEPTION WHEN OTHERS THEN v := SQLERRM; END;
  RESET ROLE;
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.send(n text, friend text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.run(n, format('SELECT send_friend_challenge(%L, ''ABC-234'', 300)', pg_temp.id(friend)))
$$;
CREATE FUNCTION pg_temp.answer(n text, cid text, yes boolean) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.run(n, format('SELECT answer_friend_challenge(%L, %L)', cid, yes))
$$;
CREATE FUNCTION pg_temp.age(cid text, secs integer) RETURNS void LANGUAGE sql AS $$
  UPDATE public.friend_challenges SET created_at = created_at - make_interval(secs => secs), answered_at = answered_at - make_interval(secs => secs) WHERE id = cid::uuid
$$;

DO $$
DECLARE c text; d text;
BEGIN
  ASSERT pg_temp.send('c', 'a') = 'NOT_FRIENDS', 'a pending request is not a friendship';
  ASSERT pg_temp.send('b', 'd') = 'NOT_FRIENDS', 'a stranger cannot be challenged';

  c := pg_temp.send('a', 'b');
  ASSERT pg_temp.run('b', 'SELECT username || base_seconds || (seconds_left BETWEEN 59 AND 60) FROM get_friend_challenge()') = 'a300true', 'the friend sees it';
  ASSERT pg_temp.run('d', 'SELECT id FROM get_friend_challenge()') IS NULL, 'nobody else sees it';
  ASSERT pg_temp.run('b', 'SELECT count(id) FROM friend_challenges') = '1' AND pg_temp.run('a', 'SELECT count(id) FROM friend_challenges') = '1', 'both can follow it';
  ASSERT pg_temp.run('d', 'SELECT count(id) FROM friend_challenges') = '0', 'a third player cannot read it';
  ASSERT pg_temp.run('b', 'SELECT room_code FROM friend_challenges') LIKE 'permission denied%', 'the code is not readable before accepting';
  ASSERT pg_temp.run('a', 'UPDATE friend_challenges SET status = ''accepted'' RETURNING id') LIKE 'permission denied%', 'no direct writes';
  ASSERT pg_temp.run('a', format('INSERT INTO friend_challenges (challenger_id, challenged_id, room_code, base_seconds) VALUES (%L, %L, ''ABC-234'', 300) RETURNING id', pg_temp.id('a'), pg_temp.id('c'))) LIKE 'permission denied%', 'no direct inserts';
  ASSERT pg_temp.answer('a', c, true) = 'CHALLENGE_GONE', 'the challenger cannot answer';
  ASSERT pg_temp.answer('d', c, true) = 'CHALLENGE_GONE', 'a third player cannot answer';
  ASSERT pg_temp.answer('b', c, true) = 'ABC-234', 'accepting gives the code';
  ASSERT pg_temp.answer('b', c, false) = 'CHALLENGE_GONE', 'it is answered once';

  ASSERT pg_temp.send('a', 'b') = 'CHALLENGE_TOO_SOON', 'two in a row are too fast';
  PERFORM pg_temp.age(c, 10);
  c := pg_temp.send('a', 'b');
  ASSERT pg_temp.answer('b', c, false) IS NULL, 'declining gives nothing';
  PERFORM pg_temp.age(c, 30);
  ASSERT pg_temp.send('a', 'b') = 'CHALLENGE_TOO_SOON', 'a no lasts a minute';
  PERFORM pg_temp.age(c, 40);
  c := pg_temp.send('a', 'b');
  PERFORM pg_temp.age(c, 61);
  ASSERT pg_temp.run('b', 'SELECT id FROM get_friend_challenge()') IS NULL, 'an old one is not shown';
  ASSERT pg_temp.answer('b', c, true) = 'CHALLENGE_GONE', 'nor accepted';

  -- Another friend: the first one closes. Then it is cancelled.
  PERFORM pg_temp.age(c, 60);
  c := pg_temp.send('a', 'b');
  d := pg_temp.send('a', 'd');
  ASSERT (SELECT status FROM friend_challenges WHERE id = c::uuid) = 'cancelled', 'one open challenge per player';
  PERFORM pg_temp.run('d', format('SELECT cancel_friend_challenge(%L)', d));
  ASSERT (SELECT status FROM friend_challenges WHERE id = d::uuid) = 'pending', 'only the challenger cancels';
  PERFORM pg_temp.run('a', format('SELECT cancel_friend_challenge(%L)', d));
  ASSERT pg_temp.answer('d', d, true) = 'CHALLENGE_GONE', 'a cancelled one cannot be accepted';

  ASSERT NOT has_function_privilege('anon', 'send_friend_challenge(uuid, text, integer)', 'execute')
     AND NOT has_function_privilege('anon', 'get_friend_challenge()', 'execute')
     AND NOT has_function_privilege('anon', 'answer_friend_challenge(uuid, boolean)', 'execute')
     AND NOT has_function_privilege('anon', 'cancel_friend_challenge(uuid)', 'execute'), 'nothing without a session';
  ASSERT EXISTS (SELECT 1 FROM pg_publication_tables WHERE tablename = 'friend_challenges'), 'Realtime follows it';
END $$;
\echo 'friend_challenges: OK'
