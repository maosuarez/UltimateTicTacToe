// irMigration.ts — upgrades a saved model's IR to the current version (pure).
// Mirrors Rust `ir::migrate`; both run the vectors in test-vectors/ir/migrations/.
//
// Saved bytes are never rewritten (a model's identity is the hash of its JSON):
// the migration runs each time a model is loaded. A model that cannot be
// migrated is RETIRED: kept, listed with the reason and exportable, not playable.

import { IR_VERSION, REMOVED_IR_NODE_KINDS } from '@ultimate-tricki/types';
import type { RetiredReason } from '@ultimate-tricki/types';

type RawIr = Record<string, unknown>;

export type MigrationResult = { ok: true; ir: RawIr } | { ok: false; retired: RetiredReason };

/** v2 only added node kinds (sensors, logic, play actions). */
const migrateV1ToV2 = (ir: RawIr): RawIr => ({ ...ir, version: 2 });
/** v3 only added node kinds; the kinds it removed retire the model before this runs. */
const migrateV2ToV3 = (ir: RawIr): RawIr => ({ ...ir, version: 3 });

/** `MIGRATIONS[i]` upgrades version `i + 1` to `i + 2`. Bumping IR_VERSION requires a new entry. */
const MIGRATIONS: readonly ((ir: RawIr) => RawIr)[] = [migrateV1ToV2, migrateV2ToV3];

function removedBlock(ir: RawIr): string | null {
  if (!Array.isArray(ir.nodes)) return null;
  for (const node of ir.nodes as unknown[]) {
    const type = typeof node === 'object' && node !== null ? (node as RawIr).type : undefined;
    const removed = REMOVED_IR_NODE_KINDS.find((kind) => kind === type);
    if (removed !== undefined) return removed;
  }
  return null;
}

/** Upgrades `ir` one version at a time. Does not validate the model otherwise. */
export function migrateIr(ir: RawIr & { version: number }): MigrationResult {
  const block = removedBlock(ir);
  if (block !== null) return { ok: false, retired: { code: 'removed_block', block } };
  const { version } = ir;
  if (!Number.isInteger(version) || version < 1 || version > IR_VERSION) {
    return { ok: false, retired: { code: 'unsupported_version', version } };
  }
  return { ok: true, ir: MIGRATIONS.slice(version - 1).reduce<RawIr>((current, step) => step(current), ir) };
}

/** Why a saved model is retired, or null when it is usable (or is not a model at all). */
export function retirementOf(irJson: string): RetiredReason | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(irJson);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const raw = parsed as RawIr;
  if (typeof raw.version !== 'number') return null;
  const result = migrateIr({ ...raw, version: raw.version });
  return result.ok ? null : result.retired;
}
