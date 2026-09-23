import { describe, it, expect } from 'vitest';
import { IR_LIMITS, IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { IrNodeType } from '@ultimate-tricki/types';
import { BLOCK_INFO, INPUT_PORT_LABELS, PALETTE_GROUPS } from '@/config/aiBlocks';
import { clampParam, defaultParams } from '@/utils/aiBuilderGraph';

const TYPES = Object.keys(IR_NODE_SPECS) as IrNodeType[];

describe('block catalog', () => {
  it('has exactly the 45 IR node types in the palette, each once, plus the Events terminal', () => {
    expect(TYPES).toHaveLength(45);
    for (const removed of ['minimax', 'flat_monte_carlo', 'win_or_block']) expect(TYPES).not.toContain(removed);
    const eventsGroup = PALETTE_GROUPS.find((g) => g.key === 'events');
    expect(eventsGroup?.blocks).toEqual(['model_output']);

    const nodeGroups = PALETTE_GROUPS.filter((g) => g.key !== 'events');
    const listed = nodeGroups.flatMap((g) => g.blocks);
    expect([...listed].sort()).toEqual([...TYPES].sort());
  });

  it('orders the palette groups as the spec lists them', () => {
    expect(PALETTE_GROUPS.map((g) => g.label)).toEqual([
      'Events',
      'Questions',
      'Logic',
      'Move Checks',
      'Actions',
      'Deciders',
      'Move Scorers',
      'Evaluators',
      'Search',
    ]);
  });

  it('covers every IR node type in exactly one palette group', () => {
    const seen = new Map<string, string>();
    for (const group of PALETTE_GROUPS) {
      for (const block of group.blocks) {
        expect(seen.has(block)).toBe(false);
        seen.set(block, group.key);
      }
    }
    for (const type of TYPES) expect(seen.has(type)).toBe(true);
  });

  it('describes every block and labels every input port', () => {
    for (const type of TYPES) {
      expect(BLOCK_INFO[type].label.length).toBeGreaterThan(0);
      expect(BLOCK_INFO[type].description.length).toBeGreaterThan(0);
      for (const port of IR_NODE_SPECS[type].inputs) expect(INPUT_PORT_LABELS[port.name]).toBeTruthy();
    }
  });

  it('exposes a parameter editor exactly for blocks that have parameters, within IR limits', () => {
    const numberParam = (type: IrNodeType, key: string) =>
      BLOCK_INFO[type].params.find((p) => p.kind === 'number' && p.key === key);

    expect(numberParam('eval_rollouts', 'playouts')).toMatchObject({
      min: IR_LIMITS.playouts.min,
      max: IR_LIMITS.playouts.max,
    });
    for (const type of ['eval_game_over', 'eval_boards_won', 'eval_two_in_row', 'eval_centers', 'eval_meta_lines', 'eval_key_boards', 'eval_tempo', 'eval_rollouts'] as const) {
      expect(numberParam(type, 'points')).toMatchObject({ min: IR_LIMITS.points.min, max: IR_LIMITS.points.max, step: 1 });
    }
    for (const type of ['their_best_reply', 'my_best_reply'] as const) {
      expect(numberParam(type, 'consider')).toMatchObject({ min: IR_LIMITS.consider.min, max: IR_LIMITS.consider.max, step: 1 });
    }
    for (const type of ['move_board_is', 'move_sends_to'] as const) {
      expect(BLOCK_INFO[type].params).toEqual([expect.objectContaining({ kind: 'enum', key: 'spot' })]);
    }
    for (const type of ['prefer_center', 'prefer_corner', 'random_noise', 'score_if', 'squeeze', 'board_value'] as const) {
      expect(numberParam(type, 'weight')).toMatchObject({ min: IR_LIMITS.weight.min, max: IR_LIMITS.weight.max });
    }
    for (const type of ['cell_is_empty', 'play_cell'] as const) {
      expect(numberParam(type, 'cell')).toMatchObject({ min: IR_LIMITS.cell.min, max: IR_LIMITS.cell.max });
    }
    expect(numberParam('count_check', 'value')).toMatchObject({
      min: IR_LIMITS.sensorValue.min,
      max: IR_LIMITS.sensorValue.max,
    });
    expect(BLOCK_INFO.count_check.params.find((p) => p.key === 'counter')).toMatchObject({ kind: 'enum' });
    expect(BLOCK_INFO.count_check.params.find((p) => p.key === 'comparison')).toMatchObject({ kind: 'enum' });

    const noParamTypes = [
      'random_move',
      'best_scored',
      'priority_list',
      'eval_sum',
      'after_my_move',
      'move_wins_game',
      'move_all_of',
      'i_have_free_move',
      'can_win_now',
      'opponent_can_win_now',
      'all_of',
      'any_of',
      'not_this',
      'if_then_else',
      'play_center',
      'play_corner',
    ] as const;
    for (const type of noParamTypes) expect(BLOCK_INFO[type].params).toHaveLength(0);
  });

  it('default numeric params are inside the limits and clampParam enforces them', () => {
    for (const type of TYPES) {
      for (const spec of BLOCK_INFO[type].params) {
        if (spec.kind !== 'number') continue;
        const value = defaultParams(type)[spec.key];
        expect(value).toBeGreaterThanOrEqual(spec.min);
        expect(value).toBeLessThanOrEqual(spec.max);
        expect(clampParam(type, spec.key, spec.max + 100)).toBe(spec.max);
        expect(clampParam(type, spec.key, spec.min - 100)).toBe(spec.min);
        expect(clampParam(type, spec.key, Number.NaN)).toBe(spec.min);
      }
    }
  });

  it('default enum params are valid options and clampParam falls back on unknown values', () => {
    for (const type of TYPES) {
      for (const spec of BLOCK_INFO[type].params) {
        if (spec.kind !== 'enum') continue;
        const value = defaultParams(type)[spec.key];
        expect(spec.options.some((o) => o.value === value)).toBe(true);
        expect(clampParam(type, spec.key, 'not_a_real_option')).toBe(value);
        const firstOption = spec.options[0].value;
        expect(clampParam(type, spec.key, firstOption)).toBe(firstOption);
      }
    }
  });
});
