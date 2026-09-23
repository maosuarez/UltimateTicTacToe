-- Migration: realtime_rooms_and_friendships
-- rooms and friendships were never added to the supabase_realtime publication,
-- so the waiting-rooms and friends subscriptions opened channels that never
-- received a change event. REPLICA IDENTITY FULL is set for complete old rows
-- in WAL, but with RLS enabled Realtime still sends only the primary key in
-- DELETE payloads — clients therefore key removals on id, not code.

-- Realtime checks each UPDATE's new row against the SELECT policy. With
-- rooms_select_waiting (status = 'waiting') the waiting -> playing update that
-- a join makes was never delivered, so other clients kept listing joined
-- rooms. The listing query filters on status itself (listWaiting), and a room
-- row only holds a code, host name/elo and time control.
DROP POLICY IF EXISTS "rooms_select_waiting" ON public.rooms;
DROP POLICY IF EXISTS "rooms_select_all" ON public.rooms;
CREATE POLICY "rooms_select_all"
  ON public.rooms FOR SELECT
  USING (true);

ALTER TABLE public.rooms       REPLICA IDENTITY FULL;
ALTER TABLE public.friendships REPLICA IDENTITY FULL;

-- Guarded twice: the publication only exists on Supabase, and a table may
-- already have been added by hand from the dashboard (ADD TABLE on a member
-- raises duplicate_object).
DO $$
DECLARE
  t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RETURN;
  END IF;
  FOREACH t IN ARRAY ARRAY['rooms', 'friendships'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END;
$$;
