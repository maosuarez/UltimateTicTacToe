// aiBuilderStore.ts — canvas state of the visual AI Builder (blocks with
// positions and parameters, connections, viewport, model name).
// Module-level, so it survives screen navigation (App unmounts pages).
// Serializable only; validation and IR compilation are pure functions in
// src/utils/aiBuilder*.ts and are never run from inside the store, except the
// connection guard in `connect`.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import i18n from '@/services/i18n';
import { IR_LIMITS } from '@ultimate-tricki/types';
import type { IrModel, IrNodeType } from '@ultimate-tricki/types';
import type {
  BuilderEdge,
  BuilderNode,
  BuilderPosition,
  BuilderViewport,
  ConnectionCheck,
  ConnectionRequest,
  NodeParams,
} from '@/types/aiBuilder.types';
import { BLOCK_INFO } from '@/config/aiBlocks';
import { checkConnection } from '@/utils/aiBuilderConnection';
import {
  OUTPUT_NODE_ID,
  clampParam,
  createInitialGraph,
  defaultParams,
  edgeId,
  irToBuilderGraph,
} from '@/utils/aiBuilderGraph';

/** Narrows `value` to `T` when it matches one of `options`' values (used for enum params). */
function isOneOf<T extends string>(value: string, options: ReadonlyArray<{ value: T }>): value is T {
  return options.some((o) => o.value === value);
}

/**
 * Clamps every param key of `patch` that the block `kind` actually has (per
 * `BLOCK_INFO[kind].params`) and merges the result into `params`. `clampParam`
 * is declared to return `number | string`; this narrows that back to the
 * param's real type (a numeric field, or one of its enum members) with a
 * runtime-checked guard instead of an unchecked cast, so a future param kind
 * only needs an entry in `aiBlocks.ts` — never a change here.
 */
function applyClampedParams(kind: IrNodeType, params: NodeParams, patch: NodeParams): NodeParams {
  const next: NodeParams = { ...params };
  for (const spec of BLOCK_INFO[kind].params) {
    if (spec.kind === 'number') {
      const value = patch[spec.key];
      if (value === undefined) continue;
      const clamped = clampParam(kind, spec.key, value);
      if (typeof clamped === 'number') next[spec.key] = clamped;
    } else if (spec.key === 'counter') {
      const value = patch.counter;
      if (value === undefined) continue;
      const clamped = clampParam(kind, spec.key, value);
      if (typeof clamped === 'string' && isOneOf(clamped, spec.options)) next.counter = clamped;
    } else if (spec.key === 'spot') {
      const value = patch.spot;
      if (value === undefined) continue;
      const clamped = clampParam(kind, spec.key, value);
      if (typeof clamped === 'string' && isOneOf(clamped, spec.options)) next.spot = clamped;
    } else {
      const value = patch.comparison;
      if (value === undefined) continue;
      const clamped = clampParam(kind, spec.key, value);
      if (typeof clamped === 'string' && isOneOf(clamped, spec.options)) next.comparison = clamped;
    }
  }
  return next;
}

interface AiBuilderState {
  modelName: string;
  /** Always contains exactly one `model_output` node (id OUTPUT_NODE_ID). */
  nodes: BuilderNode[];
  edges: BuilderEdge[];
  viewport: BuilderViewport;
  /** Counter used to generate readable, unique block ids (`eval_sum_3`). */
  nextNodeSeq: number;
}

interface AiBuilderActions {
  /** Adds a block; returns its id, or null when the block limit is reached. */
  addNode(type: IrNodeType, position: BuilderPosition): string | null;
  /** Removes a block and its connections. The Model Output node cannot be removed. */
  removeNode(id: string): void;
  setNodePosition(id: string, position: BuilderPosition): void;
  setNodeMeasured(id: string, size: { width?: number; height?: number }): void;
  setNodeSelected(id: string, selected: boolean): void;
  /** Merges `patch` into the block's params, clamping each value to the IR limits. */
  updateNodeParams(id: string, patch: NodeParams): void;
  /** Adds the connection if it passes `checkConnection`; returns the check result. */
  connect(request: ConnectionRequest): ConnectionCheck;
  removeEdge(id: string): void;
  setEdgeSelected(id: string, selected: boolean): void;
  setModelName(name: string): void;
  setViewport(viewport: BuilderViewport): void;
  /** Replaces the canvas with the given IR model (blocks are auto-laid out). */
  loadFromIr(ir: IrModel): void;
  /** Clears the canvas back to an empty model. */
  reset(): void;
}

export type AiBuilderStore = AiBuilderState & AiBuilderActions;

const INITIAL_VIEWPORT: BuilderViewport = { x: 40, y: 40, zoom: 0.9 };

function initialState(): AiBuilderState {
  return { modelName: i18n.t('builder.defaultModelName'), ...createInitialGraph(), viewport: INITIAL_VIEWPORT, nextNodeSeq: 1 };
}

const patchNode = (nodes: BuilderNode[], id: string, patch: Partial<BuilderNode>): BuilderNode[] =>
  nodes.map((n) => (n.id === id ? { ...n, ...patch } : n));

export const useAiBuilderStore = create<AiBuilderStore>()(
  devtools(
    (set, get) => ({
      ...initialState(),

      addNode: (type, position) => {
        const { nodes, nextNodeSeq } = get();
        if (nodes.filter((n) => n.id !== OUTPUT_NODE_ID).length >= IR_LIMITS.maxNodes) return null;
        let seq = nextNodeSeq;
        while (nodes.some((n) => n.id === `${type}_${seq}`)) seq++;
        const id = `${type}_${seq}`;
        set({
          nodes: [...nodes, { id, kind: type, position, params: defaultParams(type) }],
          nextNodeSeq: seq + 1,
        });
        return id;
      },

      removeNode: (id) => {
        if (id === OUTPUT_NODE_ID) return;
        set((s) => ({
          nodes: s.nodes.filter((n) => n.id !== id),
          edges: s.edges.filter((e) => e.source !== id && e.target !== id),
        }));
      },

      setNodePosition: (id, position) => set((s) => ({ nodes: patchNode(s.nodes, id, { position }) })),
      setNodeMeasured: (id, measured) => set((s) => ({ nodes: patchNode(s.nodes, id, { measured }) })),
      setNodeSelected: (id, selected) => set((s) => ({ nodes: patchNode(s.nodes, id, { selected }) })),

      updateNodeParams: (id, patch) =>
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id && n.kind !== 'model_output'
              ? { ...n, params: applyClampedParams(n.kind, n.params, patch) }
              : n,
          ),
        })),

      connect: (request) => {
        const check = checkConnection(get(), request);
        if (check.ok) {
          const edge: BuilderEdge = {
            id: edgeId(request.source, request.target, request.targetHandle),
            source: request.source,
            target: request.target,
            targetHandle: request.targetHandle,
          };
          set((s) => ({ edges: [...s.edges, edge] }));
        }
        return check;
      },

      removeEdge: (id) => set((s) => ({ edges: s.edges.filter((e) => e.id !== id) })),
      setEdgeSelected: (id, selected) =>
        set((s) => ({ edges: s.edges.map((e) => (e.id === id ? { ...e, selected } : e)) })),

      setModelName: (modelName) => set({ modelName }),
      setViewport: (viewport) => set({ viewport }),

      loadFromIr: (ir) => set({ ...initialState(), modelName: ir.name, ...irToBuilderGraph(ir) }),

      reset: () => set(initialState()),
    }),
    { name: 'AiBuilderStore' }
  )
);

// A model name nobody typed follows the language; a name the user typed never changes.
i18n.on('languageChanged', () => {
  const untouched = ['en', 'es'].some((lng) => useAiBuilderStore.getState().modelName === i18n.t('builder.defaultModelName', { lng }));
  if (untouched) useAiBuilderStore.setState({ modelName: i18n.t('builder.defaultModelName') });
});
