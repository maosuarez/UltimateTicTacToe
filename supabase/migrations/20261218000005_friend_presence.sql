-- Migration: friend_presence
-- Each user publishes their presence in the private Realtime channel
-- `presence:user:<user id>`. Only the owner publishes there; only the owner and
-- their accepted friends can join it.

-- Realtime checks read access to broadcast messages when a client joins, so
-- both extensions are readable. Nobody can send a broadcast: no policy allows it.
DROP POLICY IF EXISTS "friend_presence_read" ON realtime.messages;
CREATE POLICY "friend_presence_read"
  ON realtime.messages FOR SELECT TO authenticated
  USING (
    extension IN ('presence', 'broadcast')
    AND (
      (SELECT realtime.topic()) = 'presence:user:' || (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.friendships f
        WHERE f.status = 'accepted'
          AND (
            (f.requester_id = (SELECT auth.uid()) AND (SELECT realtime.topic()) = 'presence:user:' || f.addressee_id)
            OR (f.addressee_id = (SELECT auth.uid()) AND (SELECT realtime.topic()) = 'presence:user:' || f.requester_id)
          )
      )
    )
  );

DROP POLICY IF EXISTS "friend_presence_publish" ON realtime.messages;
CREATE POLICY "friend_presence_publish"
  ON realtime.messages FOR INSERT TO authenticated
  WITH CHECK (
    extension = 'presence'
    AND (SELECT realtime.topic()) = 'presence:user:' || (SELECT auth.uid())
  );

-- Being an accepted friend now grants access, so it needs the other person's
-- consent: until here a user could insert an accepted friendship, or accept
-- their own request. Clients already send pending requests that only the
-- addressee accepts.
DROP POLICY IF EXISTS "friendships_insert_own" ON public.friendships;
CREATE POLICY "friendships_insert_own"
  ON public.friendships FOR INSERT
  WITH CHECK (auth.uid() = requester_id AND status = 'pending');

DROP POLICY IF EXISTS "friendships_update_own" ON public.friendships;
DROP POLICY IF EXISTS "friendships_update_addressee" ON public.friendships;
CREATE POLICY "friendships_update_addressee"
  ON public.friendships FOR UPDATE
  USING (auth.uid() = addressee_id)
  WITH CHECK (auth.uid() = addressee_id);

-- Without this the addressee could also point the row at someone else.
REVOKE UPDATE ON public.friendships FROM anon, authenticated;
GRANT UPDATE (status) ON public.friendships TO authenticated;
