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
  | 'MODEL_ALREADY_REGISTERED'
  /** The IR uses a removed black-box block (minimax, flat_monte_carlo, win_or_block). */
  | 'UNSUPPORTED_BLOCK';

// ─── Community discovery ─────────────────────────────────────────────────────
// Every registered model is readable by authenticated users
// (supabase/migrations/20260923000002_ai_models_community_read.sql), so the
// "Community Agents" tab and online tournament opponents can load it.
// See openspec/changes/online-tournament-system (design.md, Decision 3).

/** A registered model as listed in the community pool (no IR, to keep listings small). */
export interface CommunityModel {
  modelHash: string;
  name: string;
  creatorUserId: string;
  /** `profiles.display_name` of the creator; null when the profile is missing. */
  creatorName: string | null;
  /** ISO timestamp of the registration. */
  registeredAt: string;
}

/** A community model with the exact registered IR bytes, ready to hand to the native engine. */
export interface CommunityModelDetail extends CommunityModel {
  /** Serialized `IrModel`, byte-identical to what was hashed into `modelHash`. */
  irJson: string;
}
