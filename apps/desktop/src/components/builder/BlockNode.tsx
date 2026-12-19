import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import type { IrComparison, IrCounter, IrSpot } from '@ultimate-tricki/types';
import type { BlockFlowNode, NodeParams, ParamKey } from '@/types/aiBuilder.types';
import { BLOCK_INFO } from '@/config/aiBlocks';
import { Icon } from '@/components/ui';
import { useBlockContract } from '@/hooks/useBlockContract';
import { useBuilderNodeActions } from '@/hooks/useBuilderNodeActions';
import { ParamEditor, type ParamValue } from './ParamEditor';

/**
 * Builds the NodeParams patch for one param edit. aiBlocks.ts guarantees each
 * ParamSpec's `key` only ever pairs with a matching value domain (e.g. `counter`
 * always carries an IrCounter) — a coupling the type system cannot see through
 * the generic ParamValue union, hence the narrow casts on the enum branch.
 */
function paramPatch(key: ParamKey, value: ParamValue): NodeParams {
  if (typeof value === 'number') {
    switch (key) {
      case 'playouts': return { playouts: value };
      case 'points': return { points: value };
      case 'consider': return { consider: value };
      case 'weight': return { weight: value };
      case 'cell': return { cell: value };
      case 'value': return { value };
      default: return {};
    }
  }
  if (key === 'counter') return { counter: value as IrCounter };
  return key === 'spot' ? { spot: value as IrSpot } : { comparison: value as IrComparison };
}

/**
 * Canvas block. Inputs (left handles) are listed under an "Inputs" heading with
 * their arity; the output (right handle) sits in a footer that names the blocks
 * it can plug into, so every connection contract is readable at a glance.
 */
export const BlockNode: FC<NodeProps<BlockFlowNode>> = ({ id, data, selected }) => {
  const { t } = useTranslation();
  const { updateNodeParams, removeNode } = useBuilderNodeActions();
  const info = BLOCK_INFO[data.kind];
  const { inputs, output } = useBlockContract(data.kind);

  const blockTitle = t(`builder.blocks.${data.kind}.label`, { defaultValue: info.label });
  const blockDesc = t(`builder.blocks.${data.kind}.description`, { defaultValue: info.description });
  const targets = output.targets.join(', ');

  return (
    <div className={`block-node${selected ? ' selected' : ''}${data.invalid ? ' invalid' : ''}`}>
      <div className="block-node-head" style={{ borderTopColor: output.color }}>
        <span className={`port-shape ${output.type}`} />
        <span className="block-node-title">{blockTitle}</span>
        <span className="chip" style={{ color: output.textColor }}>{output.label}</span>
        <button
          className="btn ghost icon nodrag"
          style={{ width: 24, height: 24, padding: 0 }}
          aria-label={t('builder.actions.deleteBlock', { label: blockTitle, defaultValue: `Delete ${blockTitle}` })}
          title={t('builder.actions.deleteBlockTitle', { defaultValue: 'Delete block' })}
          onClick={() => removeNode(id)}
        >
          <Icon name="x" size={12} />
        </button>
      </div>
      <div className="block-node-desc t-cap">{blockDesc}</div>
      {inputs.length > 0 && (
        <div className="block-section-label">{t('builder.ports.inputsHeading', { defaultValue: 'Inputs' })}</div>
      )}
      {inputs.map((port) => (
        <div key={port.name} className="block-port-row">
          <Handle
            type="target"
            id={port.name}
            position={Position.Left}
            className={`builder-handle ${port.type}`}
            style={{ background: port.color }}
            title={t('builder.ports.inputTitle', { arity: port.arityText, defaultValue: `Input: ${port.arityText}` })}
          />
          <span>{port.label}</span>
          <span className={`arity-pill ${port.arity}`} style={{ color: port.textColor }}>{port.arityText}</span>
        </div>
      ))}
      {info.params.map((param) => (
        <ParamEditor
          key={param.key}
          spec={param}
          value={data.params[param.key]}
          onChange={(value) => updateNodeParams(id, paramPatch(param.key, value))}
        />
      ))}
      <div className="block-port-row block-output-row" title={targets}>
        <div className="block-output-text">
          <span className="block-section-label inline">{t('builder.ports.outputHeading', { defaultValue: 'Output' })}</span>
          <span style={{ color: output.textColor }}>{output.label}</span>
          <span className="block-output-targets">
            {t('builder.ports.connectsTo', { targets, defaultValue: `Plugs into: ${targets}` })}
          </span>
        </div>
        <Handle
          type="source"
          position={Position.Right}
          className={`builder-handle ${output.type}`}
          style={{ background: output.color }}
          title={t('builder.ports.outputTitle', { type: output.label, defaultValue: `Output: ${output.label}` })}
        />
      </div>
    </div>
  );
};
