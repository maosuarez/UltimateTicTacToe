-- Migration: ephemeral_guests
-- A guest (anonymous user) is a throwaway account to look around the app:
-- never ranked, never rated, keeps no matches, and is deleted when it signs
-- out or 24 hours after it was created.

-- ─── profiles.is_guest ───────────────────────────────────────────────────────
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_guest boolean NOT NULL DEFAULT false;

-- Always derived from auth.users, so a client cannot set it.
CREATE OR REPLACE FUNCTION public.set_profile_is_guest()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.is_guest := COALESCE((SELECT is_anonymous FROM auth.users WHERE id = NEW.id), false);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_profiles_is_guest ON public.profiles;
CREATE TRIGGER trg_profiles_is_guest BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_profile_is_guest();

-- A guest that links a real identity stops being one.
CREATE OR REPLACE FUNCTION public.sync_profile_is_guest()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.profiles SET is_guest = COALESCE(NEW.is_anonymous, false) WHERE id = NEW.id;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_users_sync_is_guest ON auth.users;
CREATE TRIGGER trg_users_sync_is_guest AFTER UPDATE OF is_anonymous ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_is_guest();

-- Backfill (the BEFORE UPDATE trigger computes the value).
UPDATE public.profiles p SET is_guest = true
  FROM auth.users u WHERE u.id = p.id AND u.is_anonymous;

-- ─── Guests store no matches ─────────────────────────────────────────────────
-- Restrictive: combined with AND with the existing insert policies.
CREATE POLICY "matches_no_guest_insert" ON public.matches
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT COALESCE((auth.jwt()->>'is_anonymous')::boolean, false));

-- A deleted guest must not block, nor erase, the opponent's history.
ALTER TABLE public.matches
  DROP CONSTRAINT IF EXISTS matches_player_x_id_fkey,
  DROP CONSTRAINT IF EXISTS matches_player_o_id_fkey,
  ADD CONSTRAINT matches_player_x_id_fkey FOREIGN KEY (player_x_id) REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD CONSTRAINT matches_player_o_id_fkey FOREIGN KEY (player_o_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- ─── Deletion ────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public._delete_guest(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Matches with no real account on the other side belong to nobody afterwards.
  DELETE FROM public.matches m
  WHERE (m.player_x_id = p_id OR m.player_o_id = p_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id IN (m.player_x_id, m.player_o_id) AND p.id <> p_id AND NOT p.is_guest
    );
  -- Profile, stats and everything else owned by the user cascade.
  DELETE FROM auth.users WHERE id = p_id AND is_anonymous;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._delete_guest(uuid) FROM PUBLIC, anon, authenticated;

-- Called by the clients just before a guest signs out.
CREATE OR REPLACE FUNCTION public.delete_guest_account()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid() AND is_anonymous) THEN
    RETURN;
  END IF;
  -- Deleting now would take the opponent's running match with it; the purge gets it later.
  IF EXISTS (SELECT 1 FROM public.active_matches WHERE auth.uid() IN (player_x_id, player_o_id)) THEN
    RETURN;
  END IF;
  PERFORM public._delete_guest(auth.uid());
END;
$$;
REVOKE EXECUTE ON FUNCTION public.delete_guest_account() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.delete_guest_account() TO authenticated;

-- Guests that never signed out. Returns how many were deleted.
CREATE OR REPLACE FUNCTION public.purge_expired_guests()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id    uuid;
  v_count integer := 0;
BEGIN
  FOR v_id IN
    SELECT u.id FROM auth.users u
    WHERE u.is_anonymous AND u.created_at < now() - interval '24 hours'
      AND NOT EXISTS (
        SELECT 1 FROM public.active_matches a
        WHERE u.id IN (a.player_x_id, a.player_o_id) AND a.started_at > now() - interval '24 hours'
      )
  LOOP
    PERFORM public._delete_guest(v_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.purge_expired_guests() FROM PUBLIC, anon, authenticated;

-- Hourly. Without pg_cron the migration still applies; schedule the purge by hand.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule('purge-expired-guests', '17 * * * *', 'SELECT public.purge_expired_guests()');
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'pg_cron unavailable, guests are not purged on a schedule: %', SQLERRM;
END;
$$;
