-- Migration: admin_console
-- Server-side admin role, anonymous web download events and admin-only
-- metrics RPCs (openspec change admin-console-mvp, design.md D1–D3).
--
-- Access model: app_admins and download_events have RLS on and NO policies,
-- and every table privilege is revoked, so neither table is readable or
-- writable through the API. The only ways in are the SECURITY DEFINER
-- functions below; admin reads re-check public.is_admin() on every call, so
-- hiding the Admin UI on the client is never the security boundary.
--
-- Error convention (see 20260921000001): the raised message text IS the code.
--   NOT_ADMIN               caller is not in app_admins (or not signed in)
--   INVALID_DOWNLOAD_EVENT  bad platform, asset name or release tag
--
-- Idempotent: IF NOT EXISTS / CREATE OR REPLACE / ON CONFLICT DO NOTHING.

-- ─── app_admins ──────────────────────────────────────────────────────────────
-- Changed only by migrations or direct SQL by the project owner.
CREATE TABLE IF NOT EXISTS public.app_admins (
  user_id    uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_admins ENABLE ROW LEVEL SECURITY;
-- Default privileges grant table access to anon/authenticated on this project
-- (see 20260918000004), so revoke explicitly.
REVOKE ALL ON public.app_admins FROM PUBLIC, anon, authenticated;

-- Seed: resolves the id at migration time; inserts nothing if the username
-- does not exist (the owner then adds the id with SQL).
INSERT INTO public.app_admins (user_id)
SELECT id FROM public.profiles WHERE username = 'maosuarez'
ON CONFLICT (user_id) DO NOTHING;

-- ─── is_admin ────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.app_admins WHERE user_id = auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ─── download_events ─────────────────────────────────────────────────────────
-- Anonymous: no user id, no IP.
CREATE TABLE IF NOT EXISTS public.download_events (
  id          bigserial   PRIMARY KEY,
  platform    text        NOT NULL,
  asset_name  text        NOT NULL,
  release_tag text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT download_events_platform    CHECK (platform IN ('windows', 'macos', 'linux')),
  CONSTRAINT download_events_asset_name  CHECK (char_length(asset_name) BETWEEN 1 AND 200),
  CONSTRAINT download_events_release_tag CHECK (char_length(release_tag) BETWEEN 1 AND 64)
);

CREATE INDEX IF NOT EXISTS idx_download_events_created_at ON public.download_events (created_at);

ALTER TABLE public.download_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.download_events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.download_events_id_seq FROM PUBLIC, anon, authenticated;

-- ─── record_download_event ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.record_download_event(
  p_platform    text,
  p_asset_name  text,
  p_release_tag text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_platform IS NULL OR p_platform NOT IN ('windows', 'macos', 'linux')
     OR p_asset_name IS NULL OR char_length(p_asset_name) NOT BETWEEN 1 AND 200
     OR p_release_tag IS NULL OR char_length(p_release_tag) NOT BETWEEN 1 AND 64 THEN
    RAISE EXCEPTION 'INVALID_DOWNLOAD_EVENT';
  END IF;

  INSERT INTO public.download_events (platform, asset_name, release_tag)
  VALUES (p_platform, p_asset_name, p_release_tag);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_download_event(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_download_event(text, text, text) TO anon, authenticated;

-- ─── admin_usage_metrics ─────────────────────────────────────────────────────
-- Totals and last-30-days counts, computed at request time.
CREATE OR REPLACE FUNCTION public.admin_usage_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_since timestamptz := now() - interval '30 days';
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'NOT_ADMIN';
  END IF;

  RETURN jsonb_build_object(
    'registered_users', (SELECT jsonb_build_object(
        'total',   count(*),
        'last_30d', count(*) FILTER (WHERE created_at >= v_since))
      FROM auth.users WHERE NOT COALESCE(is_anonymous, false)),
    'guest_users', (SELECT jsonb_build_object(
        'total',   count(*),
        'last_30d', count(*) FILTER (WHERE created_at >= v_since))
      FROM auth.users WHERE COALESCE(is_anonymous, false)),
    'finished_matches', (SELECT jsonb_build_object(
        'total',   count(*),
        'last_30d', count(*) FILTER (WHERE created_at >= v_since))
      FROM public.matches WHERE result <> 'abandoned'),
    'registered_models', (SELECT jsonb_build_object(
        'total',   count(*),
        'last_30d', count(*) FILTER (WHERE registered_at >= v_since))
      FROM public.ai_models),
    'tournament_results', (SELECT jsonb_build_object(
        'total',   count(*),
        'last_30d', count(*) FILTER (WHERE submitted_at >= v_since))
      FROM public.tournament_results),
    'online_tournaments', (SELECT jsonb_build_object(
        'total',   count(*),
        'last_30d', count(*) FILTER (WHERE created_at >= v_since))
      FROM public.online_tournaments)
  );
END;
$$;

-- ─── admin_list_users ────────────────────────────────────────────────────────
-- Newest first, username-prefix search (case-insensitive, LIKE metacharacters
-- escaped), guests excluded unless p_include_guests. p_limit capped at 50.
-- Never returns email or other auth fields.
CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_search         text,
  p_include_guests boolean,
  p_limit          int,
  p_offset         int
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit   int  := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 50);
  v_offset  int  := GREATEST(COALESCE(p_offset, 0), 0);
  v_pattern text := replace(replace(replace(COALESCE(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_total   bigint;
  v_rows    jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'NOT_ADMIN';
  END IF;

  WITH filtered AS (
    SELECT p.id, p.username, p.display_name, p.created_at, p.rating
    FROM public.profiles p
    JOIN auth.users u ON u.id = p.id
    WHERE p.username ILIKE v_pattern ESCAPE '\'
      AND (COALESCE(p_include_guests, false) OR NOT COALESCE(u.is_anonymous, false))
  )
  SELECT
    (SELECT count(*) FROM filtered),
    COALESCE(jsonb_agg(page.row_json ORDER BY page.created_at DESC, page.id), '[]'::jsonb)
  INTO v_total, v_rows
  FROM (
    SELECT f.id, f.created_at, jsonb_build_object(
      'user_id',        f.id,
      'username',       f.username,
      'display_name',   f.display_name,
      'created_at',     f.created_at,
      'rating',         f.rating,
      'matches_played', COALESCE(s.total_matches, 0),
      'models_registered', (SELECT count(*) FROM public.ai_models m WHERE m.creator_user_id = f.id)
    ) AS row_json
    FROM filtered f
    LEFT JOIN public.user_stats s ON s.user_id = f.id
    ORDER BY f.created_at DESC, f.id
    LIMIT v_limit OFFSET v_offset
  ) page;

  RETURN jsonb_build_object('rows', v_rows, 'total', v_total);
END;
$$;

-- ─── admin_download_metrics ──────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.admin_download_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_since timestamptz := now() - interval '30 days';
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'NOT_ADMIN';
  END IF;

  RETURN jsonb_build_object(
    'total',    (SELECT count(*) FROM public.download_events),
    'last_30d', (SELECT count(*) FROM public.download_events WHERE created_at >= v_since),
    'by_platform', (
      SELECT COALESCE(jsonb_object_agg(pl.platform, jsonb_build_object(
        'total',    (SELECT count(*) FROM public.download_events e WHERE e.platform = pl.platform),
        'last_30d', (SELECT count(*) FROM public.download_events e WHERE e.platform = pl.platform AND e.created_at >= v_since)
      )), '{}'::jsonb)
      FROM (VALUES ('windows'), ('macos'), ('linux')) AS pl(platform)
    )
  );
END;
$$;

-- ─── Grants ──────────────────────────────────────────────────────────────────
-- FROM PUBLIC alone is not enough on this project (default privileges grant
-- EXECUTE to anon directly — see 20260918000004/5), so anon is named too.
REVOKE EXECUTE ON FUNCTION public.admin_usage_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_usage_metrics() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_list_users(text, boolean, int, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(text, boolean, int, int) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_download_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_download_metrics() TO authenticated;
