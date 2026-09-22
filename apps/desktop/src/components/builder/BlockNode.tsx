import type { FC } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import { IR_LIMITS, IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { IrComparison, IrCounter } from '@ultimate-tricki/types';
import type { BlockFlowNode, NodeParams, ParamKey } from '@/types/aiBuilder.types';
import { BLOCK_INFO, INPUT_PORT_LABELS, PORT_INFO } from '@/config/aiBlocks';
import { Icon } from '@/components/ui';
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
      case 'depth': return { depth: value };
      case 'playouts': return { playouts: value };
      case 'weight': return { weight: value };
      case 'cell': return { cell: value };
      case 'value': return { value };
      default: return {};
    }
  }
  return key === 'counter' ? { counter: value as IrCounter } : { comparison: value as IrComparison };
}

/** Canvas block: one output handle (right), one labeled handle per input port (left), then its params. */
export const BlockNode: FC<NodeProps<BlockFlowNode>> = ({ id, data, selected }) => {
  const { updateNodeParams, removeNode } = useBuilderNodeActions();
  const info = BLOCK_INFO[data.kind];
  const spec = IR_NODE_SPECS[data.kind];
  const out = PORT_INFO[spec.output];

  return (
    <div className={`block-node${selected ? ' selected' : ''}${data.invalid ? ' invalid' : ''}`}>
      <div className="block-node-head" style={{ borderTopColor: out.color }}>
        <span className="block-node-title">{info.label}</span>
        <span className="chip" style={{ color: out.color }}>{out.label}</span>
        <button
          className="btn ghost icon nodrag"
          style={{ width: 24, height: 24, padding: 0 }}
          aria-label={`Delete ${info.label}`}
          title="Delete block"
          onClick={() => removeNode(id)}
        >
          <Icon name="x" size={12} />
        </button>
        <Handle
          type="source"
          position={Position.Right}
          className={`builder-handle ${spec.output}`}
          style={{ background: out.color }}
          title={`Output: ${out.label}`}
        />
      </div>
      <div className="block-node-desc t-cap">{info.description}</div>
      {spec.inputs.map((port) => {
        const accepts = PORT_INFO[port.type];
        const arity = port.multi
          ? `up to ${IR_LIMITS.maxMultiInputs} ${accepts.plural}`
          : port.optional
            ? `an optional ${accepts.label}`
            : `one ${accepts.label}`;
        const tag = port.multi ? `1-${IR_LIMITS.maxMultiInputs} ${accepts.plural}` : port.optional ? `0-1 ${accepts.label}` : `1 ${accepts.label}`;
        return (
          <div key={port.name} className="block-port-row">
            <Handle
              type="target"
              id={port.name}
              position={Position.Left}
              className={`builder-handle ${port.type}`}
              style={{ background: accepts.color }}
              title={`Input: ${arity}`}
            />
            <span>{INPUT_PORT_LABELS[port.name]}</span>
            <span className="t-cap" style={{ color: accepts.color }}>{tag}</span>
          </div>
        );
      })}
      {info.params.map((param) => (
        <ParamEditor
          key={param.key}
          spec={param}
          value={data.params[param.key]}
          onChange={(value) => updateNodeParams(id, paramPatch(param.key, value))}
        />
      ))}
    </div>
  );
};
