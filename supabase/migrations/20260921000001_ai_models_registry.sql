-- Migration: ai_models_registry
-- Server-side registry of custom AI models built in the desktop AI Builder
-- (openspec/changes/ai-engineer-mvp, design.md Decision 6). A model is
-- registered at save time so the server independently records WHO uploaded
-- WHICH hash and WHEN; tournament results are later validated against this
-- table (creator_user_id must own the claimed model_hash), so nobody can claim
-- another player's model just by editing `signed_by` in a JSON file.
--
-- Same shape as the active-match RPCs (20260918000002/3): the table has RLS on
-- and NO write policy at all, so the only way a row is ever created is
-- register_ai_model(), a SECURITY DEFINER function that re-derives everything
-- it stores from the caller's JWT and from the model bytes themselves — it
-- never trusts a client-supplied hash or author.
--
-- Error convention (see 20260918000003): the raised message text IS the code.
--   NOT_AUTHENTICATED         no auth.uid() (anonymous-key caller)
--   MODEL_TOO_LARGE           ir_json over 64 KiB
--   INVALID_MODEL             not a JSON object, bad/missing name or signed_by, or p_name <> ir.name
--   SIGNER_MISMATCH           signed_by.user_id is not the caller
--   MODEL_ALREADY_REGISTERED  same hash already registered by a different user
--
-- Hashing: sha256() over a bytea is built into PostgreSQL 11+, so pgcrypto is
-- not needed. The hash covers the UTF-8 bytes of p_ir_json EXACTLY as
-- received (no re-serialisation through jsonb, which would reorder keys); the
-- client hashes the same bytes with WebCrypto (apps/desktop/src/utils/aiModelHash.ts).

CREATE TABLE public.ai_models (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_user_id  uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  model_hash       text        NOT NULL UNIQUE,
  name             text        NOT NULL,
  ir_json          text        NOT NULL,
  registered_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_models_hash_format  CHECK (model_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT ai_models_name_length  CHECK (char_length(name) BETWEEN 1 AND 80),
  CONSTRAINT ai_models_ir_json_size CHECK (octet_length(ir_json) <= 65536)
);

CREATE INDEX idx_ai_models_creator ON public.ai_models (creator_user_id);

-- ─── RLS ─────────────────────────────────────────────────────────────────────
-- A user may read their own registrations. There is deliberately no
-- INSERT/UPDATE/DELETE policy: writes go through register_ai_model() only.
ALTER TABLE public.ai_models ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ai_models_select_own"
  ON public.ai_models FOR SELECT
  USING (auth.uid() = creator_user_id);

-- Defence in depth on top of RLS: this project's default privileges grant
-- table access to anon/authenticated (see 20260918000004), so drop everything
-- except the read the policy above allows.
REVOKE ALL ON public.ai_models FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_models TO authenticated;

-- ─── register_ai_model ───────────────────────────────────────────────────────
-- Idempotent for the same user + same bytes: re-registering returns the
-- original model_hash and registered_at instead of an error, so a client retry
-- after a dropped response is safe.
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
-- FROM PUBLIC alone is not enough on this project (default privileges grant
-- EXECUTE to anon directly — see 20260918000004/5), so anon is named too.
REVOKE EXECUTE ON FUNCTION public.register_ai_model(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_ai_model(text, text) TO authenticated;
