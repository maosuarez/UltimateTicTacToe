-- Migration: friend_challenges
-- A player invites an accepted friend to a match. The challenger opens a private
-- room first and the challenge carries its code, which the friend only gets by
-- accepting. A challenge lives for 60 seconds and nobody is notified outside the
-- app. Clients read their own rows (Realtime needs it) and write only through
-- the functions below.
--
-- Apply before releasing the clients. To roll back, drop the four functions and
-- the table; nothing else refers to them.

CREATE TABLE IF NOT EXISTS public.friend_challenges (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenger_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenged_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  room_code     text NOT NULL CHECK (room_code ~ '^[A-Z0-9]{3}-[A-Z0-9]{3}$'),
  base_seconds  integer NOT NULL CHECK (base_seconds BETWEEN 60 AND 3600),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  answered_at   timestamptz,
  CHECK (challenger_id <> challenged_id)
);
CREATE INDEX IF NOT EXISTS friend_challenges_challenged_idx ON public.friend_challenges (challenged_id, status);
-- One open challenge per player.
CREATE UNIQUE INDEX IF NOT EXISTS friend_challenges_one_open_idx ON public.friend_challenges (challenger_id) WHERE status = 'pending';

ALTER TABLE public.friend_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.friend_challenges FROM anon, authenticated;
-- Everything but the room code, so it is not known before accepting.
GRANT SELECT (id, challenger_id, challenged_id, base_seconds, status, created_at, answered_at) ON public.friend_challenges TO authenticated;

DROP POLICY IF EXISTS "friend_challenges_read_own" ON public.friend_challenges;
CREATE POLICY "friend_challenges_read_own"
  ON public.friend_challenges FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) IN (challenger_id, challenged_id));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'friend_challenges'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.friend_challenges;
  END IF;
END $$;

-- ─── send ────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.send_friend_challenge(p_friend_id uuid, p_room_code text, p_base_seconds integer)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_me IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.friendships f
    WHERE f.status = 'accepted'
      AND ((f.requester_id = v_me AND f.addressee_id = p_friend_id) OR (f.addressee_id = v_me AND f.requester_id = p_friend_id))
  ) THEN
    RAISE EXCEPTION 'NOT_FRIENDS';
  END IF;

  -- One at a time per player, so two calls together cannot pass the limits.
  PERFORM pg_advisory_xact_lock(hashtextextended('friend_challenge:' || v_me, 0));

  -- "Not now" is respected for a minute, and nobody can flood a friend with cards.
  IF EXISTS (
    SELECT 1 FROM public.friend_challenges c
    WHERE c.challenger_id = v_me AND c.challenged_id = p_friend_id
      AND ((c.status = 'declined' AND c.answered_at > now() - interval '60 seconds')
           OR c.created_at > now() - interval '5 seconds')
  ) THEN
    RAISE EXCEPTION 'CHALLENGE_TOO_SOON';
  END IF;

  DELETE FROM public.friend_challenges WHERE challenger_id = v_me AND created_at < now() - interval '1 hour';
  UPDATE public.friend_challenges SET status = 'cancelled', answered_at = now()
  WHERE challenger_id = v_me AND status = 'pending';

  INSERT INTO public.friend_challenges (challenger_id, challenged_id, room_code, base_seconds)
  VALUES (v_me, p_friend_id, p_room_code, p_base_seconds)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- ─── the newest one waiting for my answer ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_friend_challenge()
RETURNS TABLE (id uuid, challenger_id uuid, username text, avatar_url text, rating integer, base_seconds integer, seconds_left integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.challenger_id, p.username, p.avatar_url, p.rating, c.base_seconds,
         CEIL(60 - EXTRACT(EPOCH FROM (now() - c.created_at)))::integer
  FROM public.friend_challenges c
  JOIN public.profiles p ON p.id = c.challenger_id
  WHERE c.challenged_id = auth.uid() AND c.status = 'pending' AND c.created_at > now() - interval '60 seconds'
  ORDER BY c.created_at DESC
  LIMIT 1;
$$;

-- ─── answer: the room code when accepted, null when declined ─────────────────
CREATE OR REPLACE FUNCTION public.answer_friend_challenge(p_id uuid, p_accept boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
BEGIN
  UPDATE public.friend_challenges
  SET status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END, answered_at = now()
  WHERE id = p_id AND challenged_id = auth.uid() AND status = 'pending' AND created_at > now() - interval '60 seconds'
  RETURNING room_code INTO v_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CHALLENGE_GONE';
  END IF;
  RETURN CASE WHEN p_accept THEN v_code END;
END;
$$;

-- ─── cancel mine; does nothing when it was already answered ──────────────────
CREATE OR REPLACE FUNCTION public.cancel_friend_challenge(p_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.friend_challenges SET status = 'cancelled', answered_at = now()
  WHERE id = p_id AND challenger_id = auth.uid() AND status = 'pending';
$$;

REVOKE EXECUTE ON FUNCTION public.send_friend_challenge(uuid, text, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_friend_challenge() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.answer_friend_challenge(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_friend_challenge(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_friend_challenge(uuid, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_friend_challenge() TO authenticated;
GRANT EXECUTE ON FUNCTION public.answer_friend_challenge(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_friend_challenge(uuid) TO authenticated;
