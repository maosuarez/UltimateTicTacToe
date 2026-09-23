-- Migration: online_tournaments
-- Online multi-device tournaments (openspec/changes/online-tournament-system,
-- design.md Decisions 1, 2 and 4). The cloud is a LEDGER and EVENT BROKER
-- only: no function here simulates a game, validates a move or evaluates an
-- AI. Matches are played on participant devices and arrive as finished
-- reports; the server checks WHO may report WHICH pairing and that the models
-- are the signed, registered entries, then tallies standings.
--
-- Same shape as register_ai_model / submit_tournament_results: RLS on, NO
-- write policy — rows are only ever written by the SECURITY DEFINER RPCs
-- below, which derive identity from the caller's JWT.
--
-- Error convention (see 20260918000003): the raised message text IS the code.
--   NOT_AUTHENTICATED            no auth.uid()
--   INVALID_TOURNAMENT           bad title / participant cap / ids
--   TOURNAMENT_NOT_FOUND         no such tournament (or not visible to the caller)
--   TOURNAMENT_NOT_OPEN          joining a tournament that is no longer `registering`
--   TOURNAMENT_FULL              max_participants reached
--   DUPLICATE_PARTICIPANT        caller already has an agent in this tournament (1 agent per person)
--   UNREGISTERED_MODEL           model_hash is not in ai_models
--   MODEL_NOT_OWNED              model_hash was registered by a different account
--   NOT_HOST                     only the host may start the tournament
--   NOT_ENOUGH_PARTICIPANTS      starting with fewer than 2 entries
--   TOURNAMENT_NOT_IN_PROGRESS   reporting outside `in_progress`
--   INVALID_PAIRING              participants not in this tournament, or X = O
--   SIGNATURE_MISMATCH           reported model hashes differ from the registered entries
--   NOT_AUTHORIZED_REPORTER      caller is neither X's owner nor the host after the 30 s timeout
--   INVALID_REPORT               bad winner or move log
--   MATCH_ALREADY_REPORTED       the pairing already has a DIFFERENT recorded outcome
--   TOURNAMENT_FINISHED          cancelling a tournament that is already completed/cancelled
--
-- Authoritative evaluator (design.md, Risks): each ordered pairing (X, O) is
-- evaluated by X's owner. If that owner's node goes silent — nothing reported
-- as X for 30 seconds (counted from the start, then from its latest report) —
-- the host may report its pairings, EXCEPT the ones where the host itself is O
-- (the host never referees its own games). The first report wins; an
-- identical re-report is an idempotent no-op.
--
-- Trust model: the server does not replay games (zero cloud game logic, see
-- specs/online-tournaments), so a report's winner is trusted from the
-- authorised evaluator; the move log is stored as its replay evidence.

-- ─── Tables ──────────────────────────────────────────────────────────────────

CREATE TABLE public.online_tournaments (
  id                       uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title                    text        NOT NULL,
  host_id                  uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  max_participants         integer     NOT NULL,
  is_public                boolean     NOT NULL DEFAULT true,
  status                   text        NOT NULL DEFAULT 'registering',
  champion_participant_id  uuid,
  created_at               timestamptz NOT NULL DEFAULT now(),
  started_at               timestamptz,
  completed_at             timestamptz,
  CONSTRAINT online_tournaments_title_length CHECK (char_length(title) BETWEEN 1 AND 80),
  CONSTRAINT online_tournaments_max_participants CHECK (max_participants BETWEEN 2 AND 16),
  CONSTRAINT online_tournaments_status CHECK (status IN ('registering', 'in_progress', 'completed', 'cancelled'))
);

CREATE INDEX idx_online_tournaments_status ON public.online_tournaments (status, created_at DESC);
CREATE INDEX idx_online_tournaments_host ON public.online_tournaments (host_id);

CREATE TABLE public.tournament_participants (
  participant_id  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id   uuid        NOT NULL REFERENCES public.online_tournaments(id) ON DELETE CASCADE,
  user_id         uuid        NOT NULL,
  model_hash      text        NOT NULL,
  model_name      text        NOT NULL,
  signed_by       jsonb       NOT NULL,
  wins            integer     NOT NULL DEFAULT 0,
  losses          integer     NOT NULL DEFAULT 0,
  draws           integer     NOT NULL DEFAULT 0,
  registered_at   timestamptz NOT NULL DEFAULT now(),
  -- 1 agent per person per tournament.
  CONSTRAINT uq_tournament_user UNIQUE (tournament_id, user_id),
  -- The database itself guarantees the entry is the caller's registered model.
  FOREIGN KEY (model_hash, user_id)
    REFERENCES public.ai_models (model_hash, creator_user_id) ON DELETE CASCADE,
  CONSTRAINT tournament_participants_counts CHECK (wins >= 0 AND losses >= 0 AND draws >= 0)
);

CREATE INDEX idx_tournament_participants_user ON public.tournament_participants (user_id);

ALTER TABLE public.online_tournaments
  ADD CONSTRAINT online_tournaments_champion_fk
  FOREIGN KEY (champion_participant_id) REFERENCES public.tournament_participants(participant_id) ON DELETE SET NULL;

CREATE TABLE public.tournament_matches (
  match_id       uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id  uuid        NOT NULL REFERENCES public.online_tournaments(id) ON DELETE CASCADE,
  player_x_id    uuid        NOT NULL REFERENCES public.tournament_participants(participant_id) ON DELETE CASCADE,
  player_o_id    uuid        NOT NULL REFERENCES public.tournament_participants(participant_id) ON DELETE CASCADE,
  winner         text        NOT NULL,
  move_count     integer     NOT NULL,
  move_log       jsonb       NOT NULL,
  reported_by    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_tournament_pairing UNIQUE (tournament_id, player_x_id, player_o_id),
  CONSTRAINT tournament_matches_distinct_players CHECK (player_x_id <> player_o_id),
  CONSTRAINT tournament_matches_winner CHECK (winner IN ('X', 'O', 'draw')),
  CONSTRAINT tournament_matches_move_count CHECK (move_count BETWEEN 0 AND 81)
);

CREATE INDEX idx_tournament_matches_tournament ON public.tournament_matches (tournament_id, created_at);

-- ─── Visibility helper ───────────────────────────────────────────────────────
-- SECURITY DEFINER so the policies below can check participation without the
-- participants policy recursing back into itself.
CREATE OR REPLACE FUNCTION public.can_view_online_tournament(p_tournament_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.online_tournaments t
    WHERE t.id = p_tournament_id
      AND (
        t.is_public
        OR t.host_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.tournament_participants p
          WHERE p.tournament_id = t.id AND p.user_id = auth.uid()
        )
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.can_view_online_tournament(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_online_tournament(uuid) TO authenticated;

-- ─── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE public.online_tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "online_tournaments_select_visible"
  ON public.online_tournaments FOR SELECT
  TO authenticated
  USING (public.can_view_online_tournament(id));

CREATE POLICY "tournament_participants_select_visible"
  ON public.tournament_participants FOR SELECT
  TO authenticated
  USING (public.can_view_online_tournament(tournament_id));

CREATE POLICY "tournament_matches_select_visible"
  ON public.tournament_matches FOR SELECT
  TO authenticated
  USING (public.can_view_online_tournament(tournament_id));

-- Defence in depth (default privileges grant table access to anon/authenticated
-- on this project, see 20260918000004).
REVOKE ALL ON public.online_tournaments, public.tournament_participants, public.tournament_matches
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.online_tournaments, public.tournament_participants, public.tournament_matches
  TO authenticated;

-- Roster, status and result changes are pushed to lobby/dashboard subscribers.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime
      ADD TABLE public.online_tournaments, public.tournament_participants, public.tournament_matches;
  END IF;
END;
$$;

-- ─── Result bus authorization (Realtime private channels) ────────────────────
-- The bus is the private broadcast channel `tournament:<id>`. Only users who
-- can see the tournament may listen, and only its entrants and host may send.
-- Guarded: realtime.messages only exists on Supabase.
CREATE OR REPLACE FUNCTION public.online_tournament_topic_id(p_topic text)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_topic ~ '^tournament:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    THEN substr(p_topic, 12)::uuid
  END;
$$;

CREATE OR REPLACE FUNCTION public.can_publish_online_tournament(p_tournament_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.online_tournaments t
    WHERE t.id = p_tournament_id
      AND (
        t.host_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.tournament_participants p
          WHERE p.tournament_id = t.id AND p.user_id = auth.uid()
        )
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.can_publish_online_tournament(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_publish_online_tournament(uuid) TO authenticated;

DO $$
BEGIN
  IF to_regclass('realtime.messages') IS NOT NULL THEN
    EXECUTE $p$
      CREATE POLICY "online_tournament_bus_read" ON realtime.messages
        FOR SELECT TO authenticated
        USING (
          realtime.messages.extension = 'broadcast'
          AND public.online_tournament_topic_id(realtime.topic()) IS NOT NULL
          AND public.can_view_online_tournament(public.online_tournament_topic_id(realtime.topic()))
        )
    $p$;
    EXECUTE $p$
      CREATE POLICY "online_tournament_bus_write" ON realtime.messages
        FOR INSERT TO authenticated
        WITH CHECK (
          realtime.messages.extension = 'broadcast'
          AND public.online_tournament_topic_id(realtime.topic()) IS NOT NULL
          AND public.can_publish_online_tournament(public.online_tournament_topic_id(realtime.topic()))
        )
    $p$;
  END IF;
END;
$$;

-- ─── Internal: insert one participant (caller already authenticated) ─────────
-- Validates and inserts with the tournament row locked, so the capacity check
-- and the unique-user check cannot race. Not exposed to clients.
CREATE OR REPLACE FUNCTION public._online_tournament_add_participant(
  p_tournament_id uuid, p_user uuid, p_model_hash text
)
RETURNS public.tournament_participants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_t      public.online_tournaments%ROWTYPE;
  v_model  public.ai_models%ROWTYPE;
  v_signer jsonb;
  v_row    public.tournament_participants%ROWTYPE;
BEGIN
  SELECT * INTO v_t FROM public.online_tournaments WHERE id = p_tournament_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_FOUND';
  END IF;
  IF v_t.status <> 'registering' THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_OPEN';
  END IF;

  IF p_model_hash IS NULL OR p_model_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'UNREGISTERED_MODEL';
  END IF;
  SELECT * INTO v_model FROM public.ai_models WHERE model_hash = p_model_hash;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'UNREGISTERED_MODEL';
  END IF;
  IF v_model.creator_user_id <> p_user THEN
    RAISE EXCEPTION 'MODEL_NOT_OWNED';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tournament_participants
    WHERE tournament_id = p_tournament_id AND user_id = p_user
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_PARTICIPANT';
  END IF;

  IF (SELECT count(*) FROM public.tournament_participants WHERE tournament_id = p_tournament_id)
     >= v_t.max_participants THEN
    RAISE EXCEPTION 'TOURNAMENT_FULL';
  END IF;

  -- register_ai_model guarantees ir_json is a JSON object with signed_by.user_id = creator.
  v_signer := (v_model.ir_json::jsonb) -> 'signed_by';

  INSERT INTO public.tournament_participants (tournament_id, user_id, model_hash, model_name, signed_by)
  VALUES (p_tournament_id, p_user, v_model.model_hash, v_model.name, v_signer)
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE EXECUTE ON FUNCTION public._online_tournament_add_participant(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._online_participant_json(p public.tournament_participants)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'participant_id', p.participant_id,
    'tournament_id',  p.tournament_id,
    'user_id',        p.user_id,
    'model_hash',     p.model_hash,
    'model_name',     p.model_name,
    'signed_by',      p.signed_by,
    'wins',           p.wins,
    'losses',         p.losses,
    'draws',          p.draws,
    'registered_at',  p.registered_at
  );
$$;

REVOKE EXECUTE ON FUNCTION public._online_participant_json(public.tournament_participants) FROM PUBLIC, anon, authenticated;

-- ─── create_online_tournament ────────────────────────────────────────────────
-- Creates the room in `registering` and, when p_model_hash is given, enters the
-- host's agent in the same transaction (a rejected entry rolls the room back).
-- Returns { tournament: {...}, participant: {...} | null }.
CREATE OR REPLACE FUNCTION public.create_online_tournament(
  p_title text, p_max_participants integer, p_is_public boolean, p_model_hash text DEFAULT NULL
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
     OR p_is_public IS NULL THEN
    RAISE EXCEPTION 'INVALID_TOURNAMENT';
  END IF;

  INSERT INTO public.online_tournaments (title, host_id, max_participants, is_public)
  VALUES (v_title, v_caller, p_max_participants, p_is_public)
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

-- ─── join_online_tournament ──────────────────────────────────────────────────
-- Enters the caller's registered model. Returns the participant row.
CREATE OR REPLACE FUNCTION public.join_online_tournament(p_tournament_id uuid, p_model_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_p      public.tournament_participants%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  IF p_tournament_id IS NULL THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_FOUND';
  END IF;

  v_p := public._online_tournament_add_participant(p_tournament_id, v_caller, p_model_hash);
  RETURN public._online_participant_json(v_p);
END;
$$;

-- ─── start_online_tournament ─────────────────────────────────────────────────
-- Host only. Closes registration; every client then derives the same
-- round-robin schedule from the roster (all ordered pairs, n * (n - 1)).
CREATE OR REPLACE FUNCTION public.start_online_tournament(p_tournament_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_t      public.online_tournaments%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  SELECT * INTO v_t FROM public.online_tournaments WHERE id = p_tournament_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_FOUND';
  END IF;
  IF v_t.host_id <> v_caller THEN
    RAISE EXCEPTION 'NOT_HOST';
  END IF;
  IF v_t.status <> 'registering' THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_OPEN';
  END IF;
  IF (SELECT count(*) FROM public.tournament_participants WHERE tournament_id = p_tournament_id) < 2 THEN
    RAISE EXCEPTION 'NOT_ENOUGH_PARTICIPANTS';
  END IF;

  UPDATE public.online_tournaments
  SET status = 'in_progress', started_at = now()
  WHERE id = p_tournament_id
  RETURNING * INTO v_t;

  RETURN to_jsonb(v_t);
END;
$$;

-- ─── report_tournament_match ─────────────────────────────────────────────────
-- Ingests one finished match played on a client. Checks the reporter and the
-- signed entries, records the outcome, updates standings and, after the last
-- pairing, completes the tournament and names the champion (most wins, then
-- most draws, then fewest losses, then earliest entry).
-- p_move_log: [{ "sb": 0..8, "cell": 0..8 }, ...] (0..81 entries; 0 when X
-- forfeited on its first move). Stored as a replay only; the server never
-- interprets it as a game.
-- Returns { match_id, duplicate, completed, champion_participant_id }.
CREATE OR REPLACE FUNCTION public.report_tournament_match(
  p_tournament_id uuid,
  p_player_x_id   uuid,
  p_player_o_id   uuid,
  p_model_x_hash  text,
  p_model_o_hash  text,
  p_winner        text,
  p_move_log      jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller   uuid := auth.uid();
  v_t        public.online_tournaments%ROWTYPE;
  v_x        public.tournament_participants%ROWTYPE;
  v_o        public.tournament_participants%ROWTYPE;
  v_existing public.tournament_matches%ROWTYPE;
  v_match_id uuid;
  v_n        integer;
  v_done     integer;
  v_champion uuid;
  v_x_last   timestamptz;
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
  WHERE tournament_id = p_tournament_id AND player_x_id = p_player_x_id AND player_o_id = p_player_o_id;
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
    -- Host takeover: X's owner silent for 30 s, and the host is not O.
    SELECT greatest(v_t.started_at, max(created_at)) INTO v_x_last
    FROM public.tournament_matches
    WHERE tournament_id = p_tournament_id AND player_x_id = p_player_x_id;
    IF v_t.host_id <> v_caller
       OR v_o.user_id = v_caller
       OR now() < coalesce(v_x_last, v_t.started_at) + interval '30 seconds' THEN
      RAISE EXCEPTION 'NOT_AUTHORIZED_REPORTER';
    END IF;
  END IF;

  INSERT INTO public.tournament_matches
    (tournament_id, player_x_id, player_o_id, winner, move_count, move_log, reported_by)
  VALUES
    (p_tournament_id, p_player_x_id, p_player_o_id, p_winner, jsonb_array_length(p_move_log), p_move_log, v_caller)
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

  IF v_done >= v_n * (v_n - 1) THEN
    -- From the recorded matches (not the counters), so it always agrees with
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

-- ─── cancel_online_tournament ───────────────────────────────────────────────
-- Host only: ends a room that can no longer finish (or should not start).
-- Recorded matches are kept.
CREATE OR REPLACE FUNCTION public.cancel_online_tournament(p_tournament_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_t      public.online_tournaments%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  SELECT * INTO v_t FROM public.online_tournaments WHERE id = p_tournament_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_FOUND';
  END IF;
  IF v_t.host_id <> v_caller THEN
    RAISE EXCEPTION 'NOT_HOST';
  END IF;
  IF v_t.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'TOURNAMENT_FINISHED';
  END IF;
  UPDATE public.online_tournaments SET status = 'cancelled', completed_at = now() WHERE id = p_tournament_id;
END;
$$;

-- ─── Grants ──────────────────────────────────────────────────────────────────
-- anon is named explicitly: default privileges on this project grant EXECUTE to
-- it directly, so FROM PUBLIC alone is not enough (see 20260918000004/5).
REVOKE EXECUTE ON FUNCTION public.create_online_tournament(text, integer, boolean, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.join_online_tournament(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.start_online_tournament(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_online_tournament(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.report_tournament_match(uuid, uuid, uuid, text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_online_tournament(text, integer, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_online_tournament(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_online_tournament(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_online_tournament(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_tournament_match(uuid, uuid, uuid, text, text, text, jsonb) TO authenticated;
