import { describe, it, expect } from 'vitest';
import { IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { BuilderNodeKind } from '@/types/aiBuilder.types';
import { BLOCK_INFO, OUTPUT_NODE_INFO, PALETTE_GROUPS } from '@/config/aiBlocks';
import { acceptingBlocks, filterPaletteGroups, normalizeSearch } from '@/utils/aiBuilderPalette';

const textOf = (kind: BuilderNodeKind): string =>
  kind === 'model_output' ? OUTPUT_NODE_INFO.label : `${BLOCK_INFO[kind].label} ${BLOCK_INFO[kind].description}`;
const kindsOf = (groups: ReturnType<typeof filterPaletteGroups>): BuilderNodeKind[] => groups.flatMap((g) => g.blocks);

describe('acceptingBlocks', () => {
  it('lists every block with an input of that type', () => {
    expect([...acceptingBlocks('scorer')].sort()).toEqual(['best_scored', 'priority_list']);
    expect([...acceptingBlocks('condition')].sort()).toEqual(['all_of', 'any_of', 'if_then_else', 'not_this']);
    expect([...acceptingBlocks('evaluator')].sort()).toEqual(['after_my_move', 'eval_sum', 'my_best_reply', 'their_best_reply']);
    expect([...acceptingBlocks('move_check')].sort()).toEqual(['move_all_of', 'move_any_of', 'move_not', 'priority_list', 'score_if']);
  });

  it('includes the Model Output terminal for Deciders', () => {
    expect([...acceptingBlocks('selector')].sort()).toEqual(['if_then_else', 'model_output']);
  });
});

describe('filterPaletteGroups', () => {
  it('returns every block when no filter is active', () => {
    const all = kindsOf(filterPaletteGroups(PALETTE_GROUPS, { query: '', type: 'all' }, textOf));
    expect(all).toEqual(PALETTE_GROUPS.flatMap((g) => g.blocks));
  });

  it('filters by output type and hides the event row', () => {
    const kinds = kindsOf(filterPaletteGroups(PALETTE_GROUPS, { query: '', type: 'scorer' }, textOf));
    expect(kinds).toEqual(['prefer_center', 'prefer_corner', 'random_noise', 'score_if', 'squeeze', 'board_value', 'after_my_move']);
    for (const kind of kinds) if (kind !== 'model_output') expect(IR_NODE_SPECS[kind].output).toBe('scorer');
  });

  it('matches the query case- and accent-insensitively and drops empty groups', () => {
    const groups = filterPaletteGroups(PALETTE_GROUPS, { query: 'CORNER', type: 'all' }, textOf);
    expect(kindsOf(groups).sort()).toEqual(['eval_key_boards', 'play_corner', 'prefer_corner']);
    expect(groups.every((g) => g.blocks.length > 0)).toBe(true);
    expect(normalizeSearch(' Lógica ')).toBe('logica');
  });

  it('returns no groups when nothing matches', () => {
    expect(filterPaletteGroups(PALETTE_GROUPS, { query: 'zzz', type: 'all' }, textOf)).toEqual([]);
  });
});
