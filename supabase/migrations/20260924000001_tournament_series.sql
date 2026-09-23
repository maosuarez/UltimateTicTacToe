-- Migration: tournament_series
-- Round-robin of series and manual host takeover (openspec/changes/
-- tournament-series-and-host-console, design.md Decision 2). Builds on
-- 20260923000001_online_tournaments and 20260921000002_tournament_results.
--
-- Series: every unordered pair of entries plays `games_per_pairing` games
-- (10..100, fixed at creation). A game is identified by (tournament, X, O,
-- game_index). Within a series X alternates: the entry registered first
-- (registered_at, then participant_id — the order clients use) is X at even
-- indices, the other entry at odd ones. The server stores no schedule; it
-- validates every report against that rule instead. The tournament completes
-- after N·n(n−1)/2 recorded games.
--
-- Host takeover (replaces the automatic 30 s rule): the host may report a game
-- whose X entry belongs to someone else only after that owner has been
-- inactive for `absence_timeout_minutes` (1..1440, fixed at creation), counted
-- from the start or from the owner's latest report AS REPORTER, whichever is
-- later. Activity is per user (reported_by), so the host's own takeover reports
-- never count as the absent owner's activity. Games where the host is O are no
-- longer excluded.
--
-- Error codes are unchanged (see 20260923000001). INVALID_PAIRING now also
-- covers a game_index outside the series or an X/O assignment that does not
-- match the alternation.
--
-- Local uploads: submit_tournament_results accepts `games_per_pairing` and
-- validates series totals; a payload without it is the legacy single-game
-- format (every ordered pair once) and is still accepted.

-- ─── Columns ─────────────────────────────────────────────────────────────────

ALTER TABLE public.online_tournaments
  ADD COLUMN games_per_pairing integer NOT NULL DEFAULT 10,
  ADD COLUMN absence_timeout_minutes integer NOT NULL DEFAULT 5,
  ADD CONSTRAINT online_tournaments_games_per_pairing CHECK (games_per_pairing BETWEEN 10 AND 100),
  ADD CONSTRAINT online_tournaments_absence_timeout CHECK (absence_timeout_minutes BETWEEN 1 AND 1440);

-- Existing rows (one game per ordered pair) become game_index 0.
ALTER TABLE public.tournament_matches
  ADD COLUMN game_index integer NOT NULL DEFAULT 0,
  ADD CONSTRAINT tournament_matches_game_index CHECK (game_index >= 0),
  DROP CONSTRAINT uq_tournament_pairing,
  ADD CONSTRAINT uq_tournament_game UNIQUE (tournament_id, player_x_id, player_o_id, game_index);

-- Latest report per reporter: the takeover rule looks it up on every host report.
CREATE INDEX idx_tournament_matches_reporter ON public.tournament_matches (tournament_id, reported_by, created_at);

-- 20 models, N = 100: 100 · 20 · 19 / 2.
ALTER TABLE public.tournament_results
  DROP CONSTRAINT tournament_results_total_matches,
  ADD CONSTRAINT tournament_results_total_matches CHECK (total_matches BETWEEN 2 AND 19000);

-- ─── create_online_tournament ────────────────────────────────────────────────
-- Signature changes: the old 4-argument function is dropped.
DROP FUNCTION public.create_online_tournament(text, integer, boolean, text);

CREATE FUNCTION public.create_online_tournament(
  p_title text,
  p_max_participants integer,
  p_is_public boolean,
  p_model_hash text DEFAULT NULL,
  p_games_per_pairing integer DEFAULT 10,
  p_absence_timeout_minutes integer DEFAULT 5
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_t      public.online_tournaments%ROWTYPE;
  v_p      public.tournament_participants%ROWTYPE;
  v_title  text := btrim(coalesce(p_title, ''));
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  IF char_length(v_title) NOT BETWEEN 1 AND 80
     OR p_max_participants IS NULL OR p_max_participants NOT BETWEEN 2 AND 16
     OR p_is_public IS NULL
     OR p_games_per_pairing IS NULL OR p_games_per_pairing NOT BETWEEN 10 AND 100
     OR p_absence_timeout_minutes IS NULL OR p_absence_timeout_minutes NOT BETWEEN 1 AND 1440 THEN
    RAISE EXCEPTION 'INVALID_TOURNAMENT';
  END IF;

  INSERT INTO public.online_tournaments
    (title, host_id, max_participants, is_public, games_per_pairing, absence_timeout_minutes)
  VALUES
    (v_title, v_caller, p_max_participants, p_is_public, p_games_per_pairing, p_absence_timeout_minutes)
  RETURNING * INTO v_t;

  IF p_model_hash IS NOT NULL THEN
    v_p := public._online_tournament_add_participant(v_t.id, v_caller, p_model_hash);
  END IF;

  RETURN jsonb_build_object(
    'tournament', to_jsonb(v_t),
    'participant', CASE WHEN v_p.participant_id IS NULL THEN NULL ELSE public._online_participant_json(v_p) END
  );
END;
$$;

-- ─── report_tournament_match ─────────────────────────────────────────────────
-- Ingests one finished game of a series. Returns
-- { match_id, duplicate, completed, champion_participant_id }.
DROP FUNCTION public.report_tournament_match(uuid, uuid, uuid, text, text, text, jsonb);

CREATE FUNCTION public.report_tournament_match(
  p_tournament_id uuid,
  p_player_x_id   uuid,
  p_player_o_id   uuid,
  p_model_x_hash  text,
  p_model_o_hash  text,
  p_winner        text,
  p_move_log      jsonb,
  p_game_index    integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller     uuid := auth.uid();
  v_t          public.online_tournaments%ROWTYPE;
  v_x          public.tournament_participants%ROWTYPE;
  v_o          public.tournament_participants%ROWTYPE;
  v_existing   public.tournament_matches%ROWTYPE;
  v_match_id   uuid;
  v_n          integer;
  v_done       integer;
  v_champion   uuid;
  v_owner_last timestamptz;
  v_x_first    boolean;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  -- Only entrants and the host may report (checked before taking the lock or
  -- revealing anything about the tournament).
  IF NOT public.can_publish_online_tournament(p_tournament_id) THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED_REPORTER';
  END IF;

  -- Serialises reports per tournament so the completion count is exact.
  SELECT * INTO v_t FROM public.online_tournaments WHERE id = p_tournament_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_FOUND';
  END IF;

  SELECT * INTO v_x FROM public.tournament_participants
  WHERE participant_id = p_player_x_id AND tournament_id = p_tournament_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_PAIRING';
  END IF;
  SELECT * INTO v_o FROM public.tournament_participants
  WHERE participant_id = p_player_o_id AND tournament_id = p_tournament_id;
  IF NOT FOUND OR v_x.participant_id = v_o.participant_id THEN
    RAISE EXCEPTION 'INVALID_PAIRING';
  END IF;

  -- The game must exist in the series: index in range, and X must be the entry
  -- registered first at even indices and the other entry at odd ones.
  IF p_game_index IS NULL OR p_game_index NOT BETWEEN 0 AND v_t.games_per_pairing - 1 THEN
    RAISE EXCEPTION 'INVALID_PAIRING';
  END IF;
  v_x_first := (v_x.registered_at, v_x.participant_id) < (v_o.registered_at, v_o.participant_id);
  IF v_x_first <> (p_game_index % 2 = 0) THEN
    RAISE EXCEPTION 'INVALID_PAIRING';
  END IF;

  IF p_winner IS NULL OR p_winner NOT IN ('X', 'O', 'draw')
     OR p_move_log IS NULL OR jsonb_typeof(p_move_log) <> 'array'
     OR jsonb_array_length(p_move_log) > 81
     OR EXISTS (
       SELECT 1 FROM jsonb_array_elements(p_move_log) AS m(v)
       WHERE jsonb_typeof(m.v) <> 'object'
          OR jsonb_typeof(m.v -> 'sb') IS DISTINCT FROM 'number'
          OR jsonb_typeof(m.v -> 'cell') IS DISTINCT FROM 'number'
          OR (m.v ->> 'sb') !~ '^[0-8]$'
          OR (m.v ->> 'cell') !~ '^[0-8]$'
     ) THEN
    RAISE EXCEPTION 'INVALID_REPORT';
  END IF;

  -- An identical re-report (e.g. retry after a dropped response) is a no-op,
  -- whatever the tournament status is now.
  SELECT * INTO v_existing FROM public.tournament_matches
  WHERE tournament_id = p_tournament_id AND player_x_id = p_player_x_id
    AND player_o_id = p_player_o_id AND game_index = p_game_index;
  IF FOUND THEN
    IF v_existing.winner <> p_winner THEN
      RAISE EXCEPTION 'MATCH_ALREADY_REPORTED';
    END IF;
    RETURN jsonb_build_object(
      'match_id', v_existing.match_id, 'duplicate', true,
      'completed', v_t.status = 'completed', 'champion_participant_id', v_t.champion_participant_id
    );
  END IF;

  IF v_t.status <> 'in_progress' THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_IN_PROGRESS';
  END IF;

  -- The reporting node must have played exactly the registered, signed entries.
  IF p_model_x_hash IS DISTINCT FROM v_x.model_hash OR p_model_o_hash IS DISTINCT FROM v_o.model_hash THEN
    RAISE EXCEPTION 'SIGNATURE_MISMATCH';
  END IF;

  IF v_x.user_id <> v_caller THEN
    -- Host takeover: X's owner inactive for the absence timeout, measured from
    -- the start or the owner's latest report as reporter.
    SELECT greatest(v_t.started_at, max(created_at)) INTO v_owner_last
    FROM public.tournament_matches
    WHERE tournament_id = p_tournament_id AND reported_by = v_x.user_id;
    IF v_t.host_id <> v_caller
       OR now() < coalesce(v_owner_last, v_t.started_at) + make_interval(mins => v_t.absence_timeout_minutes) THEN
      RAISE EXCEPTION 'NOT_AUTHORIZED_REPORTER';
    END IF;
  END IF;

  INSERT INTO public.tournament_matches
    (tournament_id, player_x_id, player_o_id, game_index, winner, move_count, move_log, reported_by)
  VALUES
    (p_tournament_id, p_player_x_id, p_player_o_id, p_game_index, p_winner,
     jsonb_array_length(p_move_log), p_move_log, v_caller)
  RETURNING match_id INTO v_match_id;

  IF p_winner = 'X' THEN
    UPDATE public.tournament_participants SET wins = wins + 1 WHERE participant_id = p_player_x_id;
    UPDATE public.tournament_participants SET losses = losses + 1 WHERE participant_id = p_player_o_id;
  ELSIF p_winner = 'O' THEN
    UPDATE public.tournament_participants SET wins = wins + 1 WHERE participant_id = p_player_o_id;
    UPDATE public.tournament_participants SET losses = losses + 1 WHERE participant_id = p_player_x_id;
  ELSE
    UPDATE public.tournament_participants SET draws = draws + 1
    WHERE participant_id IN (p_player_x_id, p_player_o_id);
  END IF;

  SELECT count(*) INTO v_n FROM public.tournament_participants WHERE tournament_id = p_tournament_id;
  SELECT count(*) INTO v_done FROM public.tournament_matches WHERE tournament_id = p_tournament_id;

  IF v_done >= v_t.games_per_pairing * v_n * (v_n - 1) / 2 THEN
    -- From the recorded games (not the counters), so it always agrees with
    -- the standings clients derive from the same rows.
    SELECT p.participant_id INTO v_champion
    FROM public.tournament_participants p
    LEFT JOIN LATERAL (
      SELECT
        count(*) FILTER (WHERE (m.player_x_id = p.participant_id AND m.winner = 'X')
                            OR (m.player_o_id = p.participant_id AND m.winner = 'O')) AS w,
        count(*) FILTER (WHERE m.winner = 'draw') AS d,
        count(*) FILTER (WHERE (m.player_x_id = p.participant_id AND m.winner = 'O')
                            OR (m.player_o_id = p.participant_id AND m.winner = 'X')) AS l
      FROM public.tournament_matches m
      WHERE m.tournament_id = p_tournament_id
        AND p.participant_id IN (m.player_x_id, m.player_o_id)
    ) r ON true
    WHERE p.tournament_id = p_tournament_id
    ORDER BY r.w DESC, r.d DESC, r.l ASC, p.registered_at ASC, p.participant_id ASC
    LIMIT 1;

    UPDATE public.online_tournaments
    SET status = 'completed', completed_at = now(), champion_participant_id = v_champion
    WHERE id = p_tournament_id;
  END IF;

  RETURN jsonb_build_object(
    'match_id', v_match_id, 'duplicate', false,
    'completed', v_champion IS NOT NULL, 'champion_participant_id', v_champion
  );
END;
$$;

-- ─── submit_tournament_results ───────────────────────────────────────────────
-- p_payload (snake_case, as sent by supabaseService.tournaments.submitResults):
--   { "tournament_id": uuid, "games_per_pairing": int (optional), "total_matches": int,
--     "standings": [ { "model_hash", "creator_user_id", "name", "wins", "losses", "draws" }, ... ] }
-- With games_per_pairing = N (10..100): total_matches = N·n(n−1)/2 and, per
-- model, wins + losses + draws = N(n−1). Without it (legacy single-game
-- format): total_matches = n(n−1) and 2(n−1) games per model.
-- Returns the stored record with the verified attribution of every model.
CREATE OR REPLACE FUNCTION public.submit_tournament_results(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller     uuid := auth.uid();
  v_id         uuid;
  v_standings  jsonb;
  v_n          integer;
  v_series     numeric;
  v_total      integer;
  v_per_model  integer;
  v_rows       jsonb := '[]'::jsonb;  -- validated standings, normalised (real integers, uuid text)
  v_hashes     text[] := '{}';
  v_elem       jsonb;
  v_hash       text;
  v_creator    text;
  v_name       text;
  v_wins       numeric;
  v_losses     numeric;
  v_draws      numeric;
  v_sum_wins   numeric := 0;
  v_sum_losses numeric := 0;
  v_header     public.tournament_results%ROWTYPE;
  v_uuid_re    constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  -- ── Shape and limits ──
  IF p_payload IS NULL
     OR jsonb_typeof(p_payload) <> 'object'
     OR octet_length(p_payload::text) > 65536 THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;

  IF jsonb_typeof(p_payload -> 'tournament_id') IS DISTINCT FROM 'string'
     OR (p_payload ->> 'tournament_id') !~ v_uuid_re THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;
  v_id := (p_payload ->> 'tournament_id')::uuid;

  v_standings := p_payload -> 'standings';
  IF jsonb_typeof(v_standings) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;
  v_n := jsonb_array_length(v_standings);
  IF v_n NOT BETWEEN 2 AND 20 THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;

  IF p_payload ? 'games_per_pairing' THEN
    -- Round-robin of series of N games per unordered pair.
    v_series := CASE WHEN jsonb_typeof(p_payload -> 'games_per_pairing') = 'number'
                     THEN (p_payload ->> 'games_per_pairing')::numeric END;
    IF v_series IS NULL OR v_series <> trunc(v_series) OR v_series NOT BETWEEN 10 AND 100 THEN
      RAISE EXCEPTION 'INVALID_PAYLOAD';
    END IF;
    v_total := v_series::integer * v_n * (v_n - 1) / 2;
    v_per_model := v_series::integer * (v_n - 1);
  ELSE
    -- Legacy: every ordered pair plays once.
    v_total := v_n * (v_n - 1);
    v_per_model := 2 * (v_n - 1);
  END IF;

  IF jsonb_typeof(p_payload -> 'total_matches') IS DISTINCT FROM 'number'
     OR p_payload -> 'total_matches' <> to_jsonb(v_total) THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(v_standings) LOOP
    IF jsonb_typeof(v_elem) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'INVALID_PAYLOAD';
    END IF;

    v_hash    := CASE WHEN jsonb_typeof(v_elem -> 'model_hash')      = 'string' THEN v_elem ->> 'model_hash'      END;
    v_creator := CASE WHEN jsonb_typeof(v_elem -> 'creator_user_id') = 'string' THEN v_elem ->> 'creator_user_id' END;
    v_name    := CASE WHEN jsonb_typeof(v_elem -> 'name')            = 'string' THEN v_elem ->> 'name'            END;
    -- Numbers are read as numeric so 3.5 or 1e400 fail the checks below
    -- instead of raising an uncoded cast error.
    v_wins    := CASE WHEN jsonb_typeof(v_elem -> 'wins')   = 'number' THEN (v_elem ->> 'wins')::numeric   END;
    v_losses  := CASE WHEN jsonb_typeof(v_elem -> 'losses') = 'number' THEN (v_elem ->> 'losses')::numeric END;
    v_draws   := CASE WHEN jsonb_typeof(v_elem -> 'draws')  = 'number' THEN (v_elem ->> 'draws')::numeric  END;

    IF v_hash IS NULL OR v_hash !~ '^[0-9a-f]{64}$'
       OR v_creator IS NULL OR v_creator !~ v_uuid_re
       OR v_name IS NULL OR char_length(v_name) NOT BETWEEN 1 AND 80
       OR v_wins IS NULL OR v_losses IS NULL OR v_draws IS NULL
       OR v_wins < 0 OR v_losses < 0 OR v_draws < 0
       OR v_wins <> trunc(v_wins) OR v_losses <> trunc(v_losses) OR v_draws <> trunc(v_draws) THEN
      RAISE EXCEPTION 'INVALID_PAYLOAD';
    END IF;

    IF v_hash = ANY (v_hashes) THEN
      RAISE EXCEPTION 'INVALID_PAYLOAD';
    END IF;
    v_hashes := v_hashes || v_hash;

    IF v_wins + v_losses + v_draws <> v_per_model THEN
      RAISE EXCEPTION 'INVALID_PAYLOAD';
    END IF;
    v_sum_wins   := v_sum_wins + v_wins;
    v_sum_losses := v_sum_losses + v_losses;

    -- Each count is now within 0..v_per_model, so the int casts cannot overflow.
    v_rows := v_rows || jsonb_build_object(
      'model_hash', v_hash, 'creator_user_id', v_creator::uuid, 'name', v_name,
      'wins', v_wins::integer, 'losses', v_losses::integer, 'draws', v_draws::integer
    );
  END LOOP;

  -- Every decisive game is one win and one loss.
  IF v_sum_wins <> v_sum_losses THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;

  -- ── Authorship: the registry is authoritative, the claim is only checked ──
  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(v_rows) AS s(model_hash text)
    LEFT JOIN public.ai_models m ON m.model_hash = s.model_hash
    WHERE m.id IS NULL
  ) THEN
    RAISE EXCEPTION 'UNREGISTERED_MODEL';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(v_rows) AS s(model_hash text, creator_user_id uuid)
    JOIN public.ai_models m ON m.model_hash = s.model_hash
    WHERE m.creator_user_id <> s.creator_user_id
  ) THEN
    RAISE EXCEPTION 'CREATOR_MISMATCH';
  END IF;

  -- ── Store (write-once; identical re-upload by the same user is a no-op) ──
  INSERT INTO public.tournament_results (tournament_id, submitted_by, total_matches)
  VALUES (v_id, v_caller, v_total)
  ON CONFLICT (tournament_id) DO NOTHING
  RETURNING * INTO v_header;

  IF FOUND THEN
    -- name and creator come from the registry, not from the payload.
    INSERT INTO public.tournament_standings
      (tournament_id, model_hash, creator_user_id, name, wins, losses, draws)
    SELECT v_id, m.model_hash, m.creator_user_id, m.name, s.wins, s.losses, s.draws
    FROM jsonb_to_recordset(v_rows) AS s(model_hash text, wins integer, losses integer, draws integer)
    JOIN public.ai_models m ON m.model_hash = s.model_hash;
  ELSE
    SELECT * INTO v_header FROM public.tournament_results WHERE tournament_id = v_id;
    IF v_header.submitted_by <> v_caller
       OR v_header.total_matches <> v_total
       OR EXISTS (
         (SELECT s.model_hash, s.wins, s.losses, s.draws
          FROM jsonb_to_recordset(v_rows) AS s(model_hash text, wins integer, losses integer, draws integer)
          EXCEPT
          SELECT t.model_hash, t.wins, t.losses, t.draws
          FROM public.tournament_standings t WHERE t.tournament_id = v_id)
         UNION ALL
         (SELECT t.model_hash, t.wins, t.losses, t.draws
          FROM public.tournament_standings t WHERE t.tournament_id = v_id
          EXCEPT
          SELECT s.model_hash, s.wins, s.losses, s.draws
          FROM jsonb_to_recordset(v_rows) AS s(model_hash text, wins integer, losses integer, draws integer))
       ) THEN
      RAISE EXCEPTION 'TOURNAMENT_ALREADY_SUBMITTED';
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'tournament_id', v_header.tournament_id,
    'submitted_at',  v_header.submitted_at,
    'total_matches', v_header.total_matches,
    'standings', (
      SELECT coalesce(jsonb_agg(
        jsonb_build_object(
          'model_hash',      t.model_hash,
          'creator_user_id', t.creator_user_id,
          'name',            t.name,
          'wins',            t.wins,
          'losses',          t.losses,
          'draws',           t.draws
        ) ORDER BY t.wins DESC, t.losses ASC, t.model_hash
      ), '[]'::jsonb)
      FROM public.tournament_standings t
      WHERE t.tournament_id = v_id
    )
  );
END;
$$;

-- ─── Grants ──────────────────────────────────────────────────────────────────
-- anon is named explicitly: default privileges on this project grant EXECUTE to
-- it directly, so FROM PUBLIC alone is not enough (see 20260918000004/5).
REVOKE EXECUTE ON FUNCTION public.create_online_tournament(text, integer, boolean, text, integer, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.report_tournament_match(uuid, uuid, uuid, text, text, text, jsonb, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_online_tournament(text, integer, boolean, text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_tournament_match(uuid, uuid, uuid, text, text, text, jsonb, integer) TO authenticated;
