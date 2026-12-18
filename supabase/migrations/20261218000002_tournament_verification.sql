-- Migration: tournament_verification
-- openspec change verify-online-tournament-results. The server never plays a
-- game, so a reported result is checked by ANOTHER participant's device: games
-- are deterministic (seed + node budget), so replaying one gives the same moves.
--
-- tournament_matches.verification_status:
--   unverified    reported, nobody has checked it. Counts once the tournament's
--                 absence timeout has passed since the report.
--   verified      another account replayed it with the same outcome. Counts.
--   unverifiable  the reporter says a move was cut by the safety timeout, so a
--                 replay may differ. Counts, shown as such.
--   disputed      a replay differs. Never counts, until a third account's replay
--                 settles it (the result that two replays agree on stays).
--
-- Who may verify (never the reporter):
--   1. The opponent, i.e. the owner of the O entry (or of the X entry, when O's
--      owner reported it in a host takeover), at any time.
--   2. Once that account has been absent for the timeout: the host or, when the
--      host reported the game, any other participant.
--   3. A disputed game: the host or, when the host reported or disputed it, any
--      participant who did neither.
--
-- Totals and the champion are derived from the rows that count, every time
-- something changes, also after completion: a late verification can correct them.
--
-- Error convention (see 20260923000001): the raised message text IS the code.
--   INVALID_REPORT           also: missing/wrong seed, budget version or hash
--   MATCH_NOT_FOUND          no such reported game
--   NOT_AUTHORIZED_VERIFIER  the caller may not verify this game (yet)

ALTER TABLE public.tournament_matches
  ADD COLUMN seed                bigint,
  ADD COLUMN budget_version      integer,
  ADD COLUMN moves_hash          text,
  ADD COLUMN verification_status text NOT NULL DEFAULT 'unverified',
  ADD COLUMN verifier_hash       text,
  ADD COLUMN verified_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN verified_at         timestamptz,
  ADD CONSTRAINT tournament_matches_verification_status
    CHECK (verification_status IN ('unverified', 'verified', 'unverifiable', 'disputed'));

-- Latest verification per account: part of the absence rule.
CREATE INDEX idx_tournament_matches_verifier ON public.tournament_matches (tournament_id, verified_by, verified_at);

-- ─── Pure helpers ────────────────────────────────────────────────────────────
-- Mirrors deriveGameSeed (apps/desktop/src/utils/onlineVerification.ts): 52 bits,
-- exact as a JavaScript number.
CREATE FUNCTION public._tournament_game_seed(p_tournament_id uuid, p_x uuid, p_o uuid, p_game_index integer)
RETURNS bigint
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT ('x' || substr(encode(sha256(convert_to(
    p_tournament_id || ':' || p_x || ':' || p_o || ':' || p_game_index, 'UTF8')), 'hex'), 1, 13))::bit(52)::bigint;
$$;

-- Mirrors hashMoves (packages/game-core/src/moveHash.ts); vectors in test-vectors/move-hash.json.
CREATE FUNCTION public._tournament_game_hash(p_winner text, p_move_log jsonb)
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT encode(sha256(convert_to(
    coalesce(string_agg((m.v ->> 'sb') || (m.v ->> 'cell'), '' ORDER BY m.n), '') || ':' || p_winner, 'UTF8')), 'hex')
  FROM jsonb_array_elements(p_move_log) WITH ORDINALITY AS m(v, n);
$$;

CREATE FUNCTION public._tournament_log_is_valid(p_winner text, p_move_log jsonb)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
SET search_path = public
AS $$
BEGIN
  IF p_winner IS NULL OR p_winner NOT IN ('X', 'O', 'draw')
     OR p_move_log IS NULL OR jsonb_typeof(p_move_log) <> 'array' THEN
    RETURN false;
  END IF;
  RETURN jsonb_array_length(p_move_log) <= 81 AND NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_move_log) AS m(v)
    WHERE jsonb_typeof(m.v) <> 'object'
       OR jsonb_typeof(m.v -> 'sb') IS DISTINCT FROM 'number'
       OR jsonb_typeof(m.v -> 'cell') IS DISTINCT FROM 'number'
       OR (m.v ->> 'sb') !~ '^[0-8]$'
       OR (m.v ->> 'cell') !~ '^[0-8]$'
  );
END;
$$;

-- ─── Totals, completion and champion ─────────────────────────────────────────
-- The caller holds the tournament row lock. A disputed game holds completion
-- for one timeout, so the host can settle it, and is then left out.
CREATE FUNCTION public._refresh_online_tournament(p_tournament_id uuid)
RETURNS public.online_tournaments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_t        public.online_tournaments%ROWTYPE;
  v_timeout  interval;
  v_n        integer;
  v_settled  integer;
  v_champion uuid;
BEGIN
  SELECT * INTO v_t FROM public.online_tournaments WHERE id = p_tournament_id;
  v_timeout := make_interval(mins => v_t.absence_timeout_minutes);

  UPDATE public.tournament_participants p
  SET wins = r.w, losses = r.l, draws = r.d
  FROM (
    SELECT q.participant_id,
      count(m.match_id) FILTER (WHERE (m.player_x_id = q.participant_id AND m.winner = 'X')
                                   OR (m.player_o_id = q.participant_id AND m.winner = 'O')) AS w,
      count(m.match_id) FILTER (WHERE m.winner = 'draw') AS d,
      count(m.match_id) FILTER (WHERE (m.player_x_id = q.participant_id AND m.winner = 'O')
                                   OR (m.player_o_id = q.participant_id AND m.winner = 'X')) AS l
    FROM public.tournament_participants q
    LEFT JOIN public.tournament_matches m
      ON m.tournament_id = q.tournament_id
     AND q.participant_id IN (m.player_x_id, m.player_o_id)
     AND (m.verification_status IN ('verified', 'unverifiable')
          OR (m.verification_status = 'unverified' AND now() >= m.created_at + v_timeout))
    WHERE q.tournament_id = p_tournament_id
    GROUP BY q.participant_id
  ) r
  WHERE p.participant_id = r.participant_id
    AND (p.wins, p.losses, p.draws) IS DISTINCT FROM (r.w::integer, r.l::integer, r.d::integer);

  SELECT count(*) INTO v_n FROM public.tournament_participants WHERE tournament_id = p_tournament_id;
  SELECT count(*) INTO v_settled FROM public.tournament_matches m
  WHERE m.tournament_id = p_tournament_id
    AND (m.verification_status IN ('verified', 'unverifiable')
         OR (m.verification_status = 'unverified' AND now() >= m.created_at + v_timeout)
         OR (m.verification_status = 'disputed' AND now() >= m.verified_at + v_timeout));

  IF v_t.status = 'completed'
     OR (v_t.status = 'in_progress' AND v_settled >= v_t.games_per_pairing * v_n * (v_n - 1) / 2) THEN
    SELECT participant_id INTO v_champion
    FROM public.tournament_participants
    WHERE tournament_id = p_tournament_id
    ORDER BY wins DESC, draws DESC, losses ASC, registered_at ASC, participant_id ASC
    LIMIT 1;

    UPDATE public.online_tournaments
    SET status = 'completed', completed_at = coalesce(completed_at, now()), champion_participant_id = v_champion
    WHERE id = p_tournament_id
      AND (status <> 'completed' OR champion_participant_id IS DISTINCT FROM v_champion);
    SELECT * INTO v_t FROM public.online_tournaments WHERE id = p_tournament_id;
  END IF;

  RETURN v_t;
END;
$$;

-- ─── report_tournament_match ─────────────────────────────────────────────────
-- 20260924000001 plus the verification inputs. They default to NULL only so an
-- outdated client gets INVALID_REPORT instead of "function not found".
DROP FUNCTION public.report_tournament_match(uuid, uuid, uuid, text, text, text, jsonb, integer);

CREATE FUNCTION public.report_tournament_match(
  p_tournament_id uuid,
  p_player_x_id   uuid,
  p_player_o_id   uuid,
  p_model_x_hash  text,
  p_model_o_hash  text,
  p_winner        text,
  p_move_log      jsonb,
  p_game_index    integer,
  p_seed           bigint  DEFAULT NULL,
  p_budget_version integer DEFAULT NULL,
  p_moves_hash     text    DEFAULT NULL,
  p_timed_out      boolean DEFAULT false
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

  IF NOT public._tournament_log_is_valid(p_winner, p_move_log)
     OR p_budget_version IS NULL OR p_budget_version < 1 OR p_timed_out IS NULL
     -- Nobody chooses the seed, so it cannot be searched for a lucky game.
     OR p_seed IS DISTINCT FROM public._tournament_game_seed(p_tournament_id, p_player_x_id, p_player_o_id, p_game_index)
     OR p_moves_hash IS DISTINCT FROM public._tournament_game_hash(p_winner, p_move_log) THEN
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
    (tournament_id, player_x_id, player_o_id, game_index, winner, move_count, move_log, reported_by,
     seed, budget_version, moves_hash, verification_status)
  VALUES
    (p_tournament_id, p_player_x_id, p_player_o_id, p_game_index, p_winner,
     jsonb_array_length(p_move_log), p_move_log, v_caller,
     p_seed, p_budget_version, p_moves_hash, CASE WHEN p_timed_out THEN 'unverifiable' ELSE 'unverified' END)
  RETURNING match_id INTO v_match_id;

  v_t := public._refresh_online_tournament(p_tournament_id);

  RETURN jsonb_build_object(
    'match_id', v_match_id, 'duplicate', false,
    'completed', v_t.status = 'completed', 'champion_participant_id', v_t.champion_participant_id
  );
END;
$$;

-- ─── submit_game_verification ────────────────────────────────────────────────
-- The outcome of replaying a reported game on the caller's device. Returns
-- { match_id, verification_status, completed, champion_participant_id }; a game
-- that is already settled is returned as it is.
CREATE FUNCTION public.submit_game_verification(
  p_match_id uuid, p_winner text, p_move_log jsonb, p_budget_version integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller   uuid := auth.uid();
  v_t        public.online_tournaments%ROWTYPE;
  v_m        public.tournament_matches%ROWTYPE;
  v_opponent uuid;
  v_last     timestamptz;
  v_hash     text;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  SELECT * INTO v_m FROM public.tournament_matches WHERE match_id = p_match_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_NOT_FOUND';
  END IF;
  IF NOT public.can_publish_online_tournament(v_m.tournament_id) OR v_m.reported_by = v_caller THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED_VERIFIER';
  END IF;

  -- Serialises verifications with reports, then re-reads the game.
  SELECT * INTO v_t FROM public.online_tournaments WHERE id = v_m.tournament_id FOR UPDATE;
  SELECT * INTO v_m FROM public.tournament_matches WHERE match_id = p_match_id;
  IF v_t.status NOT IN ('in_progress', 'completed') THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_IN_PROGRESS';
  END IF;
  IF NOT public._tournament_log_is_valid(p_winner, p_move_log)
     OR v_m.seed IS NULL OR p_budget_version IS DISTINCT FROM v_m.budget_version THEN
    RAISE EXCEPTION 'INVALID_REPORT';
  END IF;
  v_hash := public._tournament_game_hash(p_winner, p_move_log);

  IF v_m.verification_status = 'unverified' THEN
    SELECT user_id INTO v_opponent FROM public.tournament_participants
    WHERE participant_id IN (v_m.player_x_id, v_m.player_o_id) AND user_id <> v_m.reported_by
    ORDER BY (participant_id = v_m.player_o_id) DESC
    LIMIT 1;

    IF v_caller <> v_opponent THEN
      SELECT greatest(
        v_m.created_at,
        (SELECT max(created_at) FROM public.tournament_matches WHERE tournament_id = v_t.id AND reported_by = v_opponent),
        (SELECT max(verified_at) FROM public.tournament_matches WHERE tournament_id = v_t.id AND verified_by = v_opponent)
      ) INTO v_last;
      IF now() < v_last + make_interval(mins => v_t.absence_timeout_minutes)
         OR (v_caller <> v_t.host_id AND v_m.reported_by <> v_t.host_id) THEN
        RAISE EXCEPTION 'NOT_AUTHORIZED_VERIFIER';
      END IF;
    END IF;

    UPDATE public.tournament_matches
    SET verification_status = CASE WHEN v_hash = moves_hash THEN 'verified' ELSE 'disputed' END,
        verifier_hash = v_hash, verified_by = v_caller, verified_at = now()
    WHERE match_id = p_match_id;

  ELSIF v_m.verification_status = 'disputed' AND v_m.verified_by IS DISTINCT FROM v_caller THEN
    IF v_caller <> v_t.host_id AND v_t.host_id NOT IN (v_m.reported_by, coalesce(v_m.verified_by, v_m.reported_by)) THEN
      RAISE EXCEPTION 'NOT_AUTHORIZED_VERIFIER';
    END IF;
    -- Two replays agree: theirs is the game the agents play.
    IF v_hash IN (v_m.moves_hash, v_m.verifier_hash) THEN
      UPDATE public.tournament_matches
      SET verification_status = 'verified', winner = p_winner, move_log = p_move_log,
          move_count = jsonb_array_length(p_move_log), moves_hash = v_hash,
          verifier_hash = v_hash, verified_by = v_caller, verified_at = now()
      WHERE match_id = p_match_id;
    END IF;
  END IF;

  v_t := public._refresh_online_tournament(v_t.id);
  SELECT * INTO v_m FROM public.tournament_matches WHERE match_id = p_match_id;
  RETURN jsonb_build_object(
    'match_id', v_m.match_id, 'verification_status', v_m.verification_status,
    'completed', v_t.status = 'completed', 'champion_participant_id', v_t.champion_participant_id
  );
END;
$$;

-- ─── settle_online_tournament ────────────────────────────────────────────────
-- Nothing runs on the server when a timeout ends, so a connected participant
-- calls this then. Idempotent: it only re-derives the totals. Returns whether
-- the tournament is completed.
CREATE FUNCTION public.settle_online_tournament(p_tournament_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_t public.online_tournaments%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  IF NOT public.can_publish_online_tournament(p_tournament_id) THEN
    RAISE EXCEPTION 'TOURNAMENT_NOT_FOUND';
  END IF;
  PERFORM 1 FROM public.online_tournaments WHERE id = p_tournament_id FOR UPDATE;
  v_t := public._refresh_online_tournament(p_tournament_id);
  RETURN v_t.status = 'completed';
END;
$$;

-- ─── Grants ──────────────────────────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public._tournament_game_seed(uuid, uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._tournament_game_hash(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._tournament_log_is_valid(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._refresh_online_tournament(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.report_tournament_match(uuid, uuid, uuid, text, text, text, jsonb, integer, bigint, integer, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_tournament_match(uuid, uuid, uuid, text, text, text, jsonb, integer, bigint, integer, text, boolean) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_game_verification(uuid, text, jsonb, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_game_verification(uuid, text, jsonb, integer) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.settle_online_tournament(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.settle_online_tournament(uuid) TO authenticated;
