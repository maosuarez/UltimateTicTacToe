-- Migration: tie a room to its host's auth identity so a host can never have
-- more than one waiting room at a time (enforced in application code by
-- deleting the host's prior waiting rooms before inserting a new one — see
-- supabaseService.rooms.deleteAllWaitingForHost).
--
-- host_id is nullable: rooms created before this migration (or, defensively,
-- any future insert missing a session) simply aren't covered by the
-- per-host cleanup. Existing rows are left as host_id = NULL, not backfilled.

ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS host_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- Partial index matching the exact query shape of deleteAllWaitingForHost's
-- DELETE ... WHERE host_id = $1 AND status = 'waiting'.
CREATE INDEX IF NOT EXISTS rooms_host_id_waiting_idx ON public.rooms (host_id) WHERE status = 'waiting';
