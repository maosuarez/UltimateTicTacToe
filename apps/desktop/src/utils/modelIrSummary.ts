// modelIrSummary.ts — a short, display-only architecture summary derived from
// a model's raw IR JSON (version, node count, root/decider label). Used by
// AgentExplorer's detail card for both local and community models; never
// trusted for execution, only for showing the user what they are looking at.

import { BLOCK_INFO, blockLabel } from '@/config/aiBlocks';
import type { IrNodeType } from '@ultimate-tricki/types';
import type { TFunction } from 'i18next';

export interface ModelIrSummary {
  version: number;
  nodeCount: number;
  /** The root node's block kind (known or not); null when the root cannot be found. */
  rootKind: string | null;
}

function isKnownNodeType(kind: string): kind is IrNodeType {
  return kind in BLOCK_INFO;
}

/** Friendly label of the root block in the language on screen; an unknown kind shows as it is written. */
export function rootBlockLabel(t: TFunction, kind: string | null): string {
  if (kind === null) return t('tournament.explorer.unknown');
  return isKnownNodeType(kind) ? t(`builder.blocks.${kind}.label`, { defaultValue: blockLabel(kind) }) : kind;
}

interface RawIrNode {
  id?: unknown;
  type?: unknown;
}

/** Parses `irJson` into a summary. Returns null when the JSON cannot be read as a model. */
export function summarizeModelIr(irJson: string): ModelIrSummary | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(irJson);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;

  const { version, nodes, root } = parsed as Record<string, unknown>;
  if (typeof version !== 'number' || !Array.isArray(nodes) || typeof root !== 'string') return null;

  const rootNode = nodes.find(
    (n): n is RawIrNode => typeof n === 'object' && n !== null && (n as RawIrNode).id === root,
  );
  const rootType = rootNode !== undefined && typeof rootNode.type === 'string' ? rootNode.type : null;

  return { version, nodeCount: nodes.length, rootKind: rootType };
}
