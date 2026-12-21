// useBuilderCanvas.ts — binds aiBuilderStore to @xyflow/react: maps store nodes
// and edges to xyflow shapes, translates xyflow change events into store
// actions, and guards connections with the pure `checkConnection`.

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Connection, Edge, EdgeChange, NodeChange, OnConnectEnd, Viewport } from '@xyflow/react';
import type { BuilderFlowNode } from '@/types/aiBuilder.types';
import { PORT_INFO } from '@/config/aiBlocks';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { checkConnection } from '@/utils/aiBuilderConnection';
import { getOutputType } from '@/utils/aiBuilderGraph';
import type { IssueLike } from '@/utils/aiBuilderIssues';

const NOTICE_MS = 5000;

export function useBuilderCanvas(invalidNodeIds: ReadonlySet<string>) {
  const nodes = useAiBuilderStore((s) => s.nodes);
  const edges = useAiBuilderStore((s) => s.edges);
  // Read once: xyflow owns the viewport while mounted; the store only remembers it.
  const [initialViewport] = useState(() => useAiBuilderStore.getState().viewport);
  const [notice, setNotice] = useState<IssueLike | null>(null);

  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const flowNodes = useMemo<BuilderFlowNode[]>(
    () =>
      nodes.map((n): BuilderFlowNode => {
        const base = { id: n.id, position: n.position, measured: n.measured, selected: n.selected };
        return n.kind === 'model_output'
          ? { ...base, type: 'builderOutput', deletable: false, data: {} }
          : { ...base, type: 'builderBlock', data: { kind: n.kind, params: n.params, invalid: invalidNodeIds.has(n.id) } };
      }),
    [nodes, invalidNodeIds],
  );

  const flowEdges = useMemo<Edge[]>(
    () =>
      edges.map((e) => {
        const sourceKind = nodes.find((n) => n.id === e.source)?.kind;
        const type = sourceKind ? getOutputType(sourceKind) : null;
        return {
          id: e.id,
          type: 'builderEdge',
          source: e.source,
          target: e.target,
          targetHandle: e.targetHandle,
          selected: e.selected,
          style: { stroke: type ? PORT_INFO[type].color : 'var(--text-3)', strokeWidth: 2 },
        };
      }),
    [nodes, edges],
  );

  const onNodesChange = useCallback((changes: NodeChange<BuilderFlowNode>[]) => {
    const store = useAiBuilderStore.getState();
    for (const change of changes) {
      if (change.type === 'position' && change.position) store.setNodePosition(change.id, change.position);
      else if (change.type === 'dimensions' && change.dimensions) store.setNodeMeasured(change.id, change.dimensions);
      else if (change.type === 'select') store.setNodeSelected(change.id, change.selected);
      else if (change.type === 'remove') store.removeNode(change.id);
    }
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    const store = useAiBuilderStore.getState();
    for (const change of changes) {
      if (change.type === 'select') store.setEdgeSelected(change.id, change.selected);
      else if (change.type === 'remove') store.removeEdge(change.id);
    }
  }, []);

  const isValidConnection = useCallback(
    (c: Connection | Edge) =>
      checkConnection(useAiBuilderStore.getState(), {
        source: c.source,
        target: c.target,
        targetHandle: c.targetHandle ?? '',
      }).ok,
    [],
  );

  const onConnect = useCallback((c: Connection) => {
    const check = useAiBuilderStore.getState().connect({
      source: c.source,
      target: c.target,
      targetHandle: c.targetHandle ?? '',
    });
    if (!check.ok) setNotice(check);
  }, []);

  // A connection dropped on an input that rejected it: tell the user why.
  const onConnectEnd = useCallback<OnConnectEnd>((_event, state) => {
    const { fromNode, fromHandle, toNode, toHandle } = state;
    if (state.isValid !== false || !fromNode || !fromHandle || !toNode || !toHandle) return;
    const fromOutput = fromHandle.type === 'source';
    const check = checkConnection(useAiBuilderStore.getState(), {
      source: fromOutput ? fromNode.id : toNode.id,
      target: fromOutput ? toNode.id : fromNode.id,
      targetHandle: (fromOutput ? toHandle.id : fromHandle.id) ?? '',
    });
    if (!check.ok) setNotice(check);
  }, []);

  const onMoveEnd = useCallback((_event: unknown, viewport: Viewport) => {
    useAiBuilderStore.getState().setViewport(viewport);
  }, []);

  return {
    flowNodes,
    flowEdges,
    initialViewport,
    notice,
    dismissNotice: () => setNotice(null),
    onNodesChange,
    onEdgesChange,
    isValidConnection,
    onConnect,
    onConnectEnd,
    onMoveEnd,
  };
}
