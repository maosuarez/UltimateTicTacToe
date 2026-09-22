import { beforeEach, describe, expect, it } from 'vitest';
import { IR_LIMITS } from '@ultimate-tricki/types';
import type { IrComparison } from '@ultimate-tricki/types';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { compileGraphToIr } from '@/utils/aiBuilderCompile';
import { DEFAULT_MODEL_NAME, OUTPUT_NODE_ID, OUTPUT_PORT } from '@/utils/aiBuilderGraph';

const store = () => useAiBuilderStore.getState();
const compileCurrent = () => compileGraphToIr({ nodes: store().nodes, edges: store().edges }, { name: store().modelName, signedBy: null });

beforeEach(() => store().reset());

describe('aiBuilderStore', () => {
  it('starts with only the Model Output node', () => {
    expect(store().nodes.map((n) => n.id)).toEqual([OUTPUT_NODE_ID]);
    expect(store().edges).toEqual([]);
    expect(store().modelName).toBe(DEFAULT_MODEL_NAME);
  });

  it('adds blocks with unique ids and default params', () => {
    const a = store().addNode('minimax', { x: 1, y: 2 });
    const b = store().addNode('minimax', { x: 3, y: 4 });
    expect(a).not.toBeNull();
    expect(a).not.toBe(b);
    expect(store().nodes.find((n) => n.id === a)).toMatchObject({ kind: 'minimax', position: { x: 1, y: 2 }, params: { depth: 3 } });
  });

  it('refuses to add blocks beyond the IR node limit', () => {
    for (let i = 0; i < IR_LIMITS.maxNodes; i++) expect(store().addNode('random_move', { x: 0, y: 0 })).not.toBeNull();
    expect(store().addNode('random_move', { x: 0, y: 0 })).toBeNull();
    expect(store().nodes).toHaveLength(IR_LIMITS.maxNodes + 1);
  });

  it('clamps parameter updates to the IR limits', () => {
    const id = store().addNode('minimax', { x: 0, y: 0 }) ?? '';
    store().updateNodeParams(id, { depth: 99 });
    expect(store().nodes.find((n) => n.id === id)?.params.depth).toBe(IR_LIMITS.depth.max);
    store().updateNodeParams(id, { depth: -4 });
    expect(store().nodes.find((n) => n.id === id)?.params.depth).toBe(IR_LIMITS.depth.min);
    store().updateNodeParams(id, { depth: 2.6 });
    expect(store().nodes.find((n) => n.id === id)?.params.depth).toBe(3);
  });

  it('adds a v2 block with its defaults applied', () => {
    const id = store().addNode('count_check', { x: 0, y: 0 }) ?? '';
    expect(store().nodes.find((n) => n.id === id)).toMatchObject({
      kind: 'count_check',
      params: { counter: 'empty_cells_in_board', comparison: 'gte', value: 1 },
    });
  });

  it('clamps a v2 numeric param (cell) to its IR limits', () => {
    const id = store().addNode('cell_is_empty', { x: 0, y: 0 }) ?? '';
    store().updateNodeParams(id, { cell: 99 });
    expect(store().nodes.find((n) => n.id === id)?.params.cell).toBe(IR_LIMITS.cell.max);
    store().updateNodeParams(id, { cell: -1 });
    expect(store().nodes.find((n) => n.id === id)?.params.cell).toBe(IR_LIMITS.cell.min);
  });

  it('accepts a valid enum param and falls back to the default on an invalid one', () => {
    const id = store().addNode('count_check', { x: 0, y: 0 }) ?? '';
    store().updateNodeParams(id, { comparison: 'lt' });
    expect(store().nodes.find((n) => n.id === id)?.params.comparison).toBe('lt');

    // Cast simulates a value from outside the enum's option list (e.g. stale data).
    store().updateNodeParams(id, { comparison: 'not_a_real_comparison' as unknown as IrComparison });
    expect(store().nodes.find((n) => n.id === id)?.params.comparison).toBe('gte');

    store().updateNodeParams(id, { counter: 'moves_played' });
    expect(store().nodes.find((n) => n.id === id)?.params.counter).toBe('moves_played');
  });

  it('connects valid blocks, rejects invalid ones, and disconnects', () => {
    const r = store().addNode('random_move', { x: 0, y: 0 }) ?? '';
    const c = store().addNode('prefer_center', { x: 0, y: 0 }) ?? '';
    expect(store().connect({ source: c, target: OUTPUT_NODE_ID, targetHandle: OUTPUT_PORT }).ok).toBe(false);
    expect(store().edges).toHaveLength(0);
    const ok = store().connect({ source: r, target: OUTPUT_NODE_ID, targetHandle: OUTPUT_PORT });
    expect(ok.ok).toBe(true);
    expect(store().edges).toHaveLength(1);
    expect(compileCurrent().ok).toBe(true);
    store().removeEdge(store().edges[0]?.id ?? '');
    expect(store().edges).toHaveLength(0);
    expect(compileCurrent().ok).toBe(false);
  });

  it('removes a block together with its connections, but never the Model Output node', () => {
    const r = store().addNode('random_move', { x: 0, y: 0 }) ?? '';
    store().connect({ source: r, target: OUTPUT_NODE_ID, targetHandle: OUTPUT_PORT });
    store().removeNode(r);
    expect(store().nodes.map((n) => n.id)).toEqual([OUTPUT_NODE_ID]);
    expect(store().edges).toEqual([]);
    store().removeNode(OUTPUT_NODE_ID);
    expect(store().nodes.map((n) => n.id)).toEqual([OUTPUT_NODE_ID]);
  });

  it('stores positions, viewport and name; reset clears them', () => {
    const id = store().addNode('random_move', { x: 0, y: 0 }) ?? '';
    store().setNodePosition(id, { x: 50, y: 60 });
    store().setViewport({ x: 1, y: 2, zoom: 1.2 });
    store().setModelName('Champion');
    expect(store().nodes.find((n) => n.id === id)?.position).toEqual({ x: 50, y: 60 });
    expect(store().viewport).toEqual({ x: 1, y: 2, zoom: 1.2 });
    store().reset();
    expect(store().nodes).toHaveLength(1);
    expect(store().modelName).toBe(DEFAULT_MODEL_NAME);
    expect(store().viewport).not.toEqual({ x: 1, y: 2, zoom: 1.2 });
  });

  it('loads an IR model onto the canvas and compiles back to the same IR', () => {
    store().loadFromIr({
      version: 1,
      name: 'Loaded',
      signed_by: null,
      root: 'root',
      nodes: [
        { id: 'root', type: 'win_or_block' },
        { id: 'pick', type: 'best_scored' },
        { id: 'c', type: 'prefer_center', weight: 4 },
      ],
      edges: [
        { from: 'c', to: 'pick', to_port: 'scorers' },
        { from: 'pick', to: 'root', to_port: 'fallback' },
      ],
    });
    expect(store().modelName).toBe('Loaded');
    expect(store().nodes).toHaveLength(4);
    const result = compileCurrent();
    expect(result.ok && result.ir.root).toBe('root');
    expect(result.ok && result.ir.nodes.map((n) => n.id)).toEqual(['c', 'pick', 'root']);
  });
});
