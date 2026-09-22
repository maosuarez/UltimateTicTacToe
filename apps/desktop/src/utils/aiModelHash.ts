// aiModelHash.ts — the one place that turns a signed IR into the exact string
// that is hashed, uploaded, stored locally and handed to Rust. The server
// hashes the uploaded text byte for byte (register_ai_model in
// supabase/migrations/20260921000001_ai_models_registry.sql), so the same
// string must be used everywhere: never re-serialize an IR after hashing it.

import type { IrModel } from '@ultimate-tricki/types';

/**
 * Canonical JSON of an IR. `compileGraphToIr` builds IR objects with a fixed
 * key order and sorted nodes/edges, so plain JSON.stringify is deterministic.
 */
export function serializeIr(ir: IrModel): string {
  return JSON.stringify(ir);
}

/** Lowercase hex SHA-256 of the UTF-8 bytes of `irJson` (same bytes the server hashes). */
export async function hashIrJson(irJson: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(irJson));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
