// aiBuilderPalette.ts — pure helpers behind the block palette and block I/O
// badges: which blocks accept a given output type, and palette filtering.

import { IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { IrNodeType, IrPortType } from '@ultimate-tricki/types';
import type { BuilderNodeKind } from '@/types/aiBuilder.types';
import type { PaletteGroup } from '@/config/aiBlocks';

const NODE_TYPES = Object.keys(IR_NODE_SPECS) as IrNodeType[];

/**
 * Block kinds with at least one input port of `type`, i.e. where a block
 * producing `type` can be plugged in. The Model Output terminal accepts a Decider.
 */
export function acceptingBlocks(type: IrPortType): BuilderNodeKind[] {
  const kinds: BuilderNodeKind[] = NODE_TYPES.filter((kind) =>
    IR_NODE_SPECS[kind].inputs.some((port) => port.type === type),
  );
  if (type === 'selector') kinds.push('model_output');
  return kinds;
}

/** `all`, or only blocks whose output is this port type. */
export type PaletteTypeFilter = 'all' | IrPortType;

export interface PaletteFilter {
  query: string;
  type: PaletteTypeFilter;
}

/** Lowercase, accent-insensitive form used for search matching ("Lógica" matches "logica"). */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Keeps the blocks matching both the type filter and the search query
 * (against the block's displayed text, via `textOf`), dropping empty groups.
 * The Model Output event row only shows when no type filter is active.
 */
export function filterPaletteGroups(
  groups: readonly PaletteGroup[],
  filter: PaletteFilter,
  textOf: (kind: BuilderNodeKind) => string,
): PaletteGroup[] {
  const query = normalizeSearch(filter.query);
  const matches = (kind: BuilderNodeKind): boolean => {
    const typeOk = filter.type === 'all' || (kind !== 'model_output' && IR_NODE_SPECS[kind].output === filter.type);
    return typeOk && (query === '' || normalizeSearch(textOf(kind)).includes(query));
  };
  return groups
    .map((group) => ({ ...group, blocks: group.blocks.filter(matches) }))
    .filter((group) => group.blocks.length > 0);
}
