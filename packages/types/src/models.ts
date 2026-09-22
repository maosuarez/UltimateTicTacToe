// Wire types for the Supabase custom-AI-model registry: the
// `register_ai_model(p_ir_json, p_name)` RPC in
// supabase/migrations/20260921000001_ai_models_registry.sql.
// See openspec/changes/ai-engineer-mvp (design.md, Decision 6).

/** What the server recorded for a registered model (idempotent: same values on every re-registration). */
export interface RegisterModelResult {
  /** Lowercase hex SHA-256 of the UTF-8 bytes of the IR JSON, computed server-side. */
  modelHash: string;
  /** ISO timestamp of the first registration. */
  registeredAt: string;
}

/** `error.message` values `register_ai_model` raises (the message text is the code). */
export type RegisterModelErrorCode =
  | 'NOT_AUTHENTICATED'
  | 'MODEL_TOO_LARGE'
  | 'INVALID_MODEL'
  | 'SIGNER_MISMATCH'
  | 'MODEL_ALREADY_REGISTERED';
