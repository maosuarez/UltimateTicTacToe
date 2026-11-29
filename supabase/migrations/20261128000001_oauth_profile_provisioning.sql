-- ─── OAuth profile provisioning (add-oauth-social-login) ─────────────────────
-- Redefines handle_new_user so first-time Google/GitHub users get a profile
-- derived from provider metadata. Username priority:
--   username (email sign-up form) → user_name (GitHub) → preferred_username
--   → name (Google) → email prefix → Guest_XXXXXX (anonymous / nothing usable).
-- Every candidate is sanitized to the client username rules (3–20 chars,
-- starts with a letter, then [A-Za-z0-9_]); a candidate that can't satisfy
-- them is skipped. avatar_url is taken from the provider (avatar_url, then
-- picture). The unique_violation suffix retry is kept, with the base trimmed
-- so base + '_NNNN' still fits in 20 chars.
--
-- Rollback: re-apply handle_new_user from 20260923044217_sync_match_stats_and_username.sql.

CREATE OR REPLACE FUNCTION public.sanitize_username_candidate(p_raw text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  -- Common Latin accents → ASCII, other non-allowed chars → '_', collapse runs of '_', drop leading non-letters,
  -- trim trailing '_', truncate to 20. NULL when fewer than 3 chars remain.
  SELECT CASE WHEN char_length(s) >= 3 THEN s END
  FROM (
    SELECT rtrim(left(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            translate(trim(COALESCE(p_raw, '')),
              'áàäâãåéèëêíìïîóòöôõúùüûñçÁÀÄÂÃÅÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇ',
              'aaaaaaeeeeiiiiooooouuuuncAAAAAAEEEEIIIIOOOOOUUUUNC'),
            '[^A-Za-z0-9_]', '_', 'g'),
          '_+', '_', 'g'),
        '^[^A-Za-z]+', ''),
      20), '_') AS s
  ) t;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
-- SECURITY DEFINER so the trigger can write to public.profiles
-- even when the inserting context is the auth schema
SET search_path = public
AS $$
DECLARE
  meta             jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  base_username    text;
  initial_username text;
  avatar           text;
  is_guest         boolean;
  attempt          int := 0;
BEGIN
  base_username := COALESCE(
    public.sanitize_username_candidate(meta->>'username'),
    public.sanitize_username_candidate(meta->>'user_name'),
    public.sanitize_username_candidate(meta->>'preferred_username'),
    public.sanitize_username_candidate(meta->>'name'),
    public.sanitize_username_candidate(NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''))
  );
  is_guest := base_username IS NULL;
  avatar := COALESCE(
    NULLIF(trim(meta->>'avatar_url'), ''),
    NULLIF(trim(meta->>'picture'), '')
  );

  LOOP
    attempt := attempt + 1;

    IF is_guest THEN
      initial_username := 'Guest_' || (
        SELECT string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ceil(random() * 36)::int, 1), '')
        FROM generate_series(1, 6)
      );
    ELSIF attempt = 1 THEN
      initial_username := base_username;
    ELSE
      initial_username := rtrim(left(base_username, 15), '_') || '_' || lpad((floor(random() * 10000))::int::text, 4, '0');
    END IF;

    BEGIN
      INSERT INTO public.profiles (id, username, display_name, avatar_url)
      VALUES (NEW.id, initial_username, initial_username, avatar)
      ON CONFLICT (id) DO NOTHING;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempt >= 10 THEN
        RAISE;
      END IF;
    END;
  END LOOP;

  INSERT INTO public.user_stats (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;
