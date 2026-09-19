-- Migration: guest_username_generation
-- Anonymous sign-in (supabase.auth.signInAnonymously()) inserts an auth.users
-- row with NULL email. The existing handle_new_user() trigger derives
-- initial_username via split_part(NEW.email, '@', 1), which would be NULL for
-- anonymous users and violate profiles.username's NOT NULL constraint. This
-- generates a unique "Guest_XXXXXX" name for anonymous users instead, with a
-- bounded retry loop to handle the rare profiles.username unique-constraint
-- collision.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
-- SECURITY DEFINER so the trigger can write to public.profiles
-- even when the inserting context is the auth schema
SET search_path = public
AS $$
DECLARE
  initial_username text;
  attempt int;
BEGIN
  IF NEW.email IS NULL OR NEW.email = '' THEN
    -- Anonymous sign-in: generate a unique "Guest_XXXXXX" name, retrying on
    -- the rare collision against profiles.username's UNIQUE constraint.
    attempt := 0;
    LOOP
      attempt := attempt + 1;
      initial_username := 'Guest_' || (
        SELECT string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ceil(random() * 36)::int, 1), '')
        FROM generate_series(1, 6)
      );

      BEGIN
        INSERT INTO public.profiles (id, username, display_name)
        VALUES (NEW.id, initial_username, initial_username)
        ON CONFLICT (id) DO NOTHING;
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        IF attempt >= 10 THEN
          RAISE;
        END IF;
      END;
    END LOOP;
  ELSE
    -- Derive a default username from the email prefix (before the @)
    initial_username := split_part(NEW.email, '@', 1);

    INSERT INTO public.profiles (id, username, display_name)
    VALUES (
      NEW.id,
      initial_username,
      initial_username
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  INSERT INTO public.user_stats (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;
