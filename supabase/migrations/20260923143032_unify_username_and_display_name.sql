-- ─── Unify username and display_name ─────────────────────────────────────────
-- The visible name is the username. display_name is kept (tournament SignedBy,
-- RPCs and search still read it) but is always forced to equal username.

CREATE OR REPLACE FUNCTION public.sync_profile_display_name()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.display_name := NEW.username;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_profile_display_name ON public.profiles;

-- Also fires on display_name so a direct edit cannot break the invariant.
CREATE TRIGGER trg_sync_profile_display_name
  BEFORE INSERT OR UPDATE OF username, display_name ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_display_name();

-- ─── Backfill existing rows ──────────────────────────────────────────────────
UPDATE public.profiles
SET display_name = username
WHERE display_name IS DISTINCT FROM username;
