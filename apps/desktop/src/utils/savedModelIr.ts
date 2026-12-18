// savedModelIr.ts — reads a saved model's IR back for the builder's model
// library (pure): parsing, and which saved models belong to the current account.

import { isIrNodeType } from '@ultimate-tricki/types';
import type { IrModel } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';
import { migrateIr } from '@/utils/irMigration';
import { irSignerId } from '@/utils/myAgents';

/**
 * Parses a saved model's `irJson` into an IrModel of the current version, or
 * null when it is not one or is retired (see irMigration.ts).
 * Only the top-level shape and the node kinds are checked (a removed black-box
 * kind cannot be put on the canvas): the JSON was produced by our own compiler
 * at save time, and the builder re-validates the graph once it is on the canvas.
 */
export function parseSavedIr(irJson: string): IrModel | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(irJson);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const m = parsed as Record<string, unknown>;
  if (typeof m.version !== 'number' || typeof m.name !== 'string' || typeof m.root !== 'string') return null;
  if (!Array.isArray(m.nodes) || !Array.isArray(m.edges)) return null;
  const kindsKnown = m.nodes.every((n: unknown) => typeof n === 'object' && n !== null && isIrNodeType((n as Record<string, unknown>).type));
  if (!kindsKnown) return null;
  const migrated = migrateIr({ ...m, version: m.version });
  // Shape checked above; node/edge contents are validated by the builder after loading.
  return migrated.ok ? (migrated.ir as unknown as IrModel) : null;
}

/** Saved models the current account may edit: signed by it, or unsigned drafts. Newest first is kept. */
export function ownSavedModels(models: readonly LocalModel[], currentUserId: string | null): LocalModel[] {
  return models.filter((m) => {
    const signer = irSignerId(m.irJson);
    return signer === null || signer === currentUserId;
  });
}
