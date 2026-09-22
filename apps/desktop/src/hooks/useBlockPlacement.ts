// useBlockPlacement.ts — adds palette blocks to the canvas, either at a dropped
// screen position or, for click-to-add, at the first free spot of the visible canvas.
// Must be used under <ReactFlowProvider>.

import { useCallback } from 'react';
import type { RefObject } from 'react';
import { useReactFlow } from '@xyflow/react';
import { IR_LIMITS } from '@ultimate-tricki/types';
import type { IrNodeType } from '@ultimate-tricki/types';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { OUTPUT_NODE_ID, findFreePosition } from '@/utils/aiBuilderGraph';

// Roughly half of a block's rendered size, so it lands centered under the cursor.
const HALF_NODE = { x: 110, y: 40 } as const;

export function useBlockPlacement(canvasRef: RefObject<HTMLElement | null>) {
  const { screenToFlowPosition } = useReactFlow();
  const addNode = useAiBuilderStore((s) => s.addNode);
  const blockCount = useAiBuilderStore((s) => s.nodes.filter((n) => n.id !== OUTPUT_NODE_ID).length);

  const dropAt = useCallback(
    (type: IrNodeType, clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const inside =
        rect && clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
      if (!inside) return;
      const p = screenToFlowPosition({ x: clientX, y: clientY });
      addNode(type, { x: p.x - HALF_NODE.x, y: p.y - HALF_NODE.y });
    },
    [addNode, canvasRef, screenToFlowPosition],
  );

  const addAtFreeSpot = useCallback(
    (type: IrNodeType) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const topLeft = screenToFlowPosition({ x: rect.left, y: rect.top });
      const bottomRight = screenToFlowPosition({ x: rect.right, y: rect.bottom });
      const area = { x: topLeft.x, y: topLeft.y, width: bottomRight.x - topLeft.x, height: bottomRight.y - topLeft.y };
      addNode(type, findFreePosition(useAiBuilderStore.getState().nodes, area));
    },
    [addNode, canvasRef, screenToFlowPosition],
  );

  return { dropAt, addAtFreeSpot, blockCount, isFull: blockCount >= IR_LIMITS.maxNodes };
}
