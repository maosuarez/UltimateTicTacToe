// savedModelIr.ts — reads a saved model's IR back for the builder's model
// library (pure): parsing, and which saved models belong to the current account.

import { SUPPORTED_IR_VERSIONS, isIrNodeType } from '@ultimate-tricki/types';
import type { IrModel } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';
import { irSignerId } from '@/utils/myAgents';

/**
 * Parses a saved model's `irJson` into an IrModel, or null when it is not one.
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
  const versionOk = SUPPORTED_IR_VERSIONS.some((v) => v === m.version);
  if (!versionOk || typeof m.name !== 'string' || typeof m.root !== 'string') return null;
  if (!Array.isArray(m.nodes) || !Array.isArray(m.edges)) return null;
  const kindsKnown = m.nodes.every((n: unknown) => typeof n === 'object' && n !== null && isIrNodeType((n as Record<string, unknown>).type));
  if (!kindsKnown) return null;
  // Shape checked above; node/edge contents are validated by the builder after loading.
  return parsed as IrModel;
}

/** Saved models the current account may edit: signed by it, or unsigned drafts. Newest first is kept. */
export function ownSavedModels(models: readonly LocalModel[], currentUserId: string | null): LocalModel[] {
  return models.filter((m) => {
    const signer = irSignerId(m.irJson);
    return signer === null || signer === currentUserId;
  });
}
