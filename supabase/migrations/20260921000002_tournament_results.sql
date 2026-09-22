-- Migration: tournament_results
-- Server-side store for the final standings of local AI tournaments
-- (openspec/changes/ai-engineer-mvp, task 4.5, design.md Decision 6). The
-- tournament itself runs on the player's machine, so the server cannot replay
-- it; what it CAN and does verify is authorship: every standing must name a
-- model_hash that exists in public.ai_models (20260921000001) AND the
-- creator_user_id the client claims must be the user who registered that hash.
-- The stored creator and name always come from ai_models, never from the
-- payload, so results are attributed only to the real creator.
--
-- Same shape as register_ai_model: RLS on, NO write policy — the only way rows
-- are created is submit_tournament_results(), a SECURITY DEFINER function that
-- validates the whole payload first and inserts everything in one transaction
-- (any RAISE rolls back, so a rejected upload leaves no partial rows).
--
-- Error convention (see 20260918000003): the raised message text IS the code.
--   NOT_AUTHENTICATED            no auth.uid() (anonymous-key caller)
--   INVALID_PAYLOAD              bad shape/limits (2..20 unique standings, non-negative
--                                integers, ids well formed) or implausible arithmetic
--                                (per model wins+losses+draws = 2*(n-1); sum(wins) =
--                                sum(losses); total_matches = n*(n-1))
--   UNREGISTERED_MODEL           a standing's model_hash is not in ai_models
--   CREATOR_MISMATCH             claimed creator_user_id is not who registered that hash
--   TOURNAMENT_ALREADY_SUBMITTED tournament_id exists and this is not an identical
--                                re-upload by the same user
--
-- Idempotency: re-submitting the SAME payload for a tournament_id by the SAME
-- user returns the stored record instead of an error, so a client retry after a
-- dropped response is safe (same rule as register_ai_model). Anything else for
-- an existing tournament_id (other user, or different numbers) is rejected:
-- results are write-once.
--
-- Known limit (MVP): match results are reported by the client and cannot be
-- independently verified here; the arithmetic checks only reject impossible
-- tables, not fabricated-but-consistent ones.

-- The composite key lets tournament_standings reference (model_hash,
-- creator_user_id) together, so the database itself guarantees that a stored
-- attribution matches the registry. model_hash is already unique, so this adds
-- no new restriction on ai_models.
ALTER TABLE public.ai_models
  ADD CONSTRAINT ai_models_hash_creator_key UNIQUE (model_hash, creator_user_id);

CREATE TABLE public.tournament_results (
  tournament_id  uuid        PRIMARY KEY,
  submitted_by   uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  submitted_at   timestamptz NOT NULL DEFAULT now(),
  total_matches  integer     NOT NULL,
  CONSTRAINT tournament_results_total_matches CHECK (total_matches BETWEEN 2 AND 380)
);

CREATE INDEX idx_tournament_results_submitter ON public.tournament_results (submitted_by);

CREATE TABLE public.tournament_standings (
  tournament_id    uuid    NOT NULL REFERENCES public.tournament_results(tournament_id) ON DELETE CASCADE,
  model_hash       text    NOT NULL,
  creator_user_id  uuid    NOT NULL,
  name             text    NOT NULL,
  wins             integer NOT NULL,
  losses           integer NOT NULL,
  draws            integer NOT NULL,
  PRIMARY KEY (tournament_id, model_hash),
  FOREIGN KEY (model_hash, creator_user_id)
    REFERENCES public.ai_models (model_hash, creator_user_id) ON DELETE CASCADE,
  CONSTRAINT tournament_standings_counts CHECK (wins >= 0 AND losses >= 0 AND draws >= 0)
);

CREATE INDEX idx_tournament_standings_creator ON public.tournament_standings (creator_user_id);

-- ─── RLS ─────────────────────────────────────────────────────────────────────
-- The submitter reads their own uploads; a model's creator also reads the
-- standings attributed to them. No INSERT/UPDATE/DELETE policy: writes go
-- through submit_tournament_results() only.
ALTER TABLE public.tournament_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_standings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tournament_results_select_submitter"
  ON public.tournament_results FOR SELECT
  USING (auth.uid() = submitted_by);

CREATE POLICY "tournament_standings_select_own"
  ON public.tournament_standings FOR SELECT
  USING (
    auth.uid() = creator_user_id
    OR EXISTS (
      SELECT 1 FROM public.tournament_results r
      WHERE r.tournament_id = tournament_standings.tournament_id
        AND r.submitted_by = auth.uid()
    )
  );

-- Defence in depth on top of RLS (default privileges grant table access to
-- anon/authenticated on this project, see 20260918000004).
REVOKE ALL ON public.tournament_results, public.tournament_standings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.tournament_results, public.tournament_standings TO authenticated;

-- ─── submit_tournament_results ───────────────────────────────────────────────
-- p_payload (snake_case, as sent by supabaseService.tournaments.submitResults):
--   { "tournament_id": uuid, "total_matches": int,
--     "standings": [ { "model_hash", "creator_user_id", "name", "wins", "losses", "draws" }, ... ] }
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

  -- Round robin, every ordered pair plays once.
  IF jsonb_typeof(p_payload -> 'total_matches') IS DISTINCT FROM 'number'
     OR p_payload -> 'total_matches' <> to_jsonb(v_n * (v_n - 1)) THEN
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

    -- Every model plays every other model twice (once as X, once as O).
    IF v_wins + v_losses + v_draws <> 2 * (v_n - 1) THEN
      RAISE EXCEPTION 'INVALID_PAYLOAD';
    END IF;
    v_sum_wins   := v_sum_wins + v_wins;
    v_sum_losses := v_sum_losses + v_losses;

    -- Each count is now within 0..2*(n-1), so the int casts cannot overflow.
    v_rows := v_rows || jsonb_build_object(
      'model_hash', v_hash, 'creator_user_id', v_creator::uuid, 'name', v_name,
      'wins', v_wins::integer, 'losses', v_losses::integer, 'draws', v_draws::integer
    );
  END LOOP;

  -- Every decisive match is one win and one loss.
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
  VALUES (v_id, v_caller, v_n * (v_n - 1))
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
REVOKE EXECUTE ON FUNCTION public.submit_tournament_results(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_tournament_results(jsonb) TO authenticated;
