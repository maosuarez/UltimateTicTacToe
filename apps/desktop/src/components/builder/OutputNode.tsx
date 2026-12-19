import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import type { OutputFlowNode } from '@/types/aiBuilder.types';
import { OUTPUT_NODE_INFO, PORT_INFO } from '@/config/aiBlocks';
import { OUTPUT_PORT } from '@/utils/aiBuilderGraph';

/**
 * Terminal "Model Output" node (canvas-only, not part of the IR). The Decider
 * plugged into it becomes the model's root. It cannot be deleted.
 */
export const OutputNode: FC<NodeProps<OutputFlowNode>> = ({ selected }) => {
  const { t } = useTranslation();
  const label = t('builder.blocks.model_output.label', { defaultValue: OUTPUT_NODE_INFO.label });
  const description = t('builder.blocks.model_output.description', { defaultValue: OUTPUT_NODE_INFO.description });
  const portLabel = t('builder.ports.finalDecider', { defaultValue: OUTPUT_NODE_INFO.portLabel });
  const selectorLabel = t('builder.ports.selector', { defaultValue: PORT_INFO.selector.label });

  return (
    <div className={`block-node output${selected ? ' selected' : ''}`}>
      <div className="block-node-head">
        <span className="block-node-title">{label}</span>
      </div>
      <div className="block-node-desc t-cap">{description}</div>
      <div className="block-port-row">
        <Handle
          type="target"
          id={OUTPUT_PORT}
          position={Position.Left}
          className="builder-handle selector"
          style={{ background: PORT_INFO.selector.color }}
          title={t('builder.ports.inputOneDecider', { defaultValue: 'Input: one Decider' })}
        />
        <span>{portLabel}</span>
        <span className="arity-pill required" style={{ color: PORT_INFO.selector.textColor }}>
          {t('builder.ports.arityRequired', { type: selectorLabel, defaultValue: `Required · 1 ${selectorLabel}` })}
        </span>
      </div>
    </div>
  );
};
