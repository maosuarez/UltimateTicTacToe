-- Migration: purge_black_box_models
-- The AI Builder no longer has black-box deciders (openspec change
-- ai-builder-glass-box-strategy, design.md D9): the node kinds `minimax`,
-- `flat_monte_carlo` and `win_or_block` were removed from every IR version.
--
-- 1. Permanently deletes every registered model whose IR uses one of them.
--    tournament_standings (20260921000002) and tournament_participants
--    (20260923000001) reference ai_models (model_hash, creator_user_id)
--    ON DELETE CASCADE, so their rows go too. This is intentional and was
--    approved by the product owner after reviewing the affected rows.
-- 2. Re-creates register_ai_model with a guard that refuses such a model.
--
-- Error convention (see 20260921000001): the raised message text IS the code.
--   UNSUPPORTED_BLOCK  the IR contains a node of a removed black-box kind
--
-- Idempotent: the DELETE matches nothing on a second run, and the function is
-- replaced with the same body.

-- ─── 1. Purge ────────────────────────────────────────────────────────────────
DELETE FROM public.ai_models
WHERE ir_json::jsonb @? '$.nodes[*] ? (@.type == "minimax" || @.type == "flat_monte_carlo" || @.type == "win_or_block")';

-- ─── 2. register_ai_model with the removed-kind guard ────────────────────────
-- Identical to 20260921000001 except for the UNSUPPORTED_BLOCK check.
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
  END IF;

  RETURN jsonb_build_object(
    'model_hash',    v_row.model_hash,
    'registered_at', v_row.registered_at
  );
END;
$$;

-- ─── Grants ──────────────────────────────────────────────────────────────────
-- CREATE OR REPLACE keeps existing grants; restated so the migration is
-- self-contained (see 20260921000001 for why anon is named explicitly).
REVOKE EXECUTE ON FUNCTION public.register_ai_model(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_ai_model(text, text) TO authenticated;
