import type { FC } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import type { OutputFlowNode } from '@/types/aiBuilder.types';
import { OUTPUT_NODE_INFO, PORT_INFO } from '@/config/aiBlocks';
import { OUTPUT_PORT } from '@/utils/aiBuilderGraph';

/**
 * Terminal "Model Output" node (canvas-only, not part of the IR). The Decider
 * plugged into it becomes the model's root. It cannot be deleted.
 */
export const OutputNode: FC<NodeProps<OutputFlowNode>> = ({ selected }) => (
  <div className={`block-node output${selected ? ' selected' : ''}`}>
    <div className="block-node-head">
      <span className="block-node-title">{OUTPUT_NODE_INFO.label}</span>
    </div>
    <div className="block-node-desc t-cap">{OUTPUT_NODE_INFO.description}</div>
    <div className="block-port-row">
      <Handle
        type="target"
        id={OUTPUT_PORT}
        position={Position.Left}
        className="builder-handle selector"
        style={{ background: PORT_INFO.selector.color }}
        title="Input: one Decider"
      />
      <span>{OUTPUT_NODE_INFO.portLabel}</span>
      <span className="t-cap" style={{ color: PORT_INFO.selector.color }}>1 {PORT_INFO.selector.label}</span>
    </div>
  </div>
);
