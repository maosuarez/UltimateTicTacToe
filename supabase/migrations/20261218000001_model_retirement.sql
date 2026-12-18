-- Migration: model_retirement
-- openspec change non-destructive-model-evolution. A model that a schema or IR
-- change leaves behind is RETIRED (status + reason), never deleted: it stays
-- readable and the tournaments it played keep referencing it.
--
-- 1. ai_models.status / retired_reason.
-- 2. Deleting a model with tournament history is refused: the two foreign keys
--    from history to ai_models lose ON DELETE CASCADE. Account deletion still
--    removes the account's rows, now through direct keys to auth.users.
-- 3. register_ai_model and tournament entry refuse a retired model.
--
-- Error convention (see 20260921000001): the raised message text IS the code.
--   MODEL_RETIRED  the model was registered and later retired

-- ─── 1. Status ───────────────────────────────────────────────────────────────
ALTER TABLE public.ai_models
  ADD COLUMN status text NOT NULL DEFAULT 'active',
  ADD COLUMN retired_reason text,
  ADD CONSTRAINT ai_models_status_valid CHECK (status IN ('active', 'retired')),
  ADD CONSTRAINT ai_models_retired_reason CHECK ((status = 'retired') = (retired_reason IS NOT NULL));

-- ─── 2. History outlives the model ───────────────────────────────────────────
ALTER TABLE public.tournament_standings
  DROP CONSTRAINT tournament_standings_model_hash_creator_user_id_fkey,
  ADD CONSTRAINT tournament_standings_model_fkey
    FOREIGN KEY (model_hash, creator_user_id) REFERENCES public.ai_models (model_hash, creator_user_id),
  ADD CONSTRAINT tournament_standings_creator_fkey
    FOREIGN KEY (creator_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.tournament_participants
  DROP CONSTRAINT tournament_participants_model_hash_user_id_fkey,
  ADD CONSTRAINT tournament_participants_model_fkey
    FOREIGN KEY (model_hash, user_id) REFERENCES public.ai_models (model_hash, creator_user_id),
  ADD CONSTRAINT tournament_participants_user_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- ─── 3. register_ai_model ────────────────────────────────────────────────────
-- Identical to 20260925000001 except for the MODEL_RETIRED check.
CREATE OR REPLACE FUNCTION public.register_ai_model(p_ir_json text, p_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_bytes  bytea;
  v_ir     jsonb;
  v_signer jsonb;
  v_hash   text;
  v_row    public.ai_models%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  IF p_ir_json IS NULL OR p_name IS NULL THEN
    RAISE EXCEPTION 'INVALID_MODEL';
  END IF;

  v_bytes := convert_to(p_ir_json, 'UTF8');
  IF octet_length(v_bytes) > 65536 THEN
    RAISE EXCEPTION 'MODEL_TOO_LARGE';
  END IF;

  BEGIN
    v_ir := p_ir_json::jsonb;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'INVALID_MODEL';
  END;

  IF jsonb_typeof(v_ir) <> 'object'
     OR jsonb_typeof(v_ir -> 'name') IS DISTINCT FROM 'string'
     OR (v_ir ->> 'name') <> p_name
     OR char_length(p_name) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'INVALID_MODEL';
  END IF;

  IF v_ir @? '$.nodes[*] ? (@.type == "minimax" || @.type == "flat_monte_carlo" || @.type == "win_or_block")' THEN
    RAISE EXCEPTION 'UNSUPPORTED_BLOCK';
  END IF;

  v_signer := v_ir -> 'signed_by';
  IF jsonb_typeof(v_signer) IS DISTINCT FROM 'object'
     OR jsonb_typeof(v_signer -> 'user_id') IS DISTINCT FROM 'string' THEN
    RAISE EXCEPTION 'INVALID_MODEL';
  END IF;

  IF (v_signer ->> 'user_id') <> v_caller::text THEN
    RAISE EXCEPTION 'SIGNER_MISMATCH';
  END IF;

  v_hash := encode(sha256(v_bytes), 'hex');

  INSERT INTO public.ai_models (creator_user_id, model_hash, name, ir_json)
  VALUES (v_caller, v_hash, p_name, p_ir_json)
  ON CONFLICT (model_hash) DO NOTHING
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    SELECT * INTO v_row FROM public.ai_models WHERE model_hash = v_hash;
    IF v_row.creator_user_id <> v_caller THEN
      RAISE EXCEPTION 'MODEL_ALREADY_REGISTERED';
    END IF;
    IF v_row.status = 'retired' THEN
      RAISE EXCEPTION 'MODEL_RETIRED';
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'model_hash',    v_row.model_hash,
    'registered_at', v_row.registered_at
  );
END;
$$;

-- ─── 4. Tournament entry ─────────────────────────────────────────────────────
-- Identical to 20260923000001 except for the MODEL_RETIRED check. Used by
-- create_online_tournament and join_online_tournament.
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
  IF v_model.status = 'retired' THEN
    RAISE EXCEPTION 'MODEL_RETIRED';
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

-- CREATE OR REPLACE keeps existing grants; restated so the migration is self-contained.
REVOKE EXECUTE ON FUNCTION public.register_ai_model(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_ai_model(text, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public._online_tournament_add_participant(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
