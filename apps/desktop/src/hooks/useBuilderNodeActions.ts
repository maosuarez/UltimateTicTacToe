// useBuilderNodeActions.ts — stable store actions used by the custom canvas
// nodes (rendered by xyflow, so they cannot receive callbacks as props).

import { useAiBuilderStore } from '@/stores/aiBuilderStore';

export function useBuilderNodeActions() {
  const updateNodeParams = useAiBuilderStore((s) => s.updateNodeParams);
  const removeNode = useAiBuilderStore((s) => s.removeNode);
  return { updateNodeParams, removeNode };
}
