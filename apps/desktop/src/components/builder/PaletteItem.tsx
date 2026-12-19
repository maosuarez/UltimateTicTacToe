import type { FC, PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { IrNodeType } from '@ultimate-tricki/types';
import { BLOCK_INFO, OUTPUT_NODE_INFO, PORT_INFO } from '@/config/aiBlocks';
import { useBlockContract } from '@/hooks/useBlockContract';

export interface DraggableProps {
  isFull: boolean;
  onAdd: (type: IrNodeType) => void;
  onPointerDown: (type: IrNodeType, e: ReactPointerEvent) => void;
  wasDrag: () => boolean;
}

/** One draggable block, with IN/OUT badges so its connection contract is visible before it is placed. */
export const PaletteBlockItem: FC<DraggableProps & { type: IrNodeType }> = ({ type, isFull, onAdd, onPointerDown, wasDrag }) => {
  const { t } = useTranslation();
  const info = BLOCK_INFO[type];
  const { inputs, output } = useBlockContract(type);
  const label = t(`builder.blocks.${type}.label`, { defaultValue: info.label });
  const description = t(`builder.blocks.${type}.description`, { defaultValue: info.description });
  const inShort = t('builder.ports.inShort', { defaultValue: 'IN' });
  const outShort = t('builder.ports.outShort', { defaultValue: 'OUT' });

  return (
    <button
      className={`palette-item ${output.type}`}
      disabled={isFull}
      title={description}
      onPointerDown={(e) => onPointerDown(type, e)}
      onClick={() => !wasDrag() && onAdd(type)}
    >
      <div className="row" style={{ gap: 6 }}>
        <span className={`port-shape ${output.type}`} />
        <span className="palette-item-title">{label}</span>
      </div>
      <div className="palette-item-desc">{description}</div>
      <div className="palette-badges">
        {inputs.map((port) => (
          <span key={port.name} className="io-badge" style={{ color: port.textColor }}>
            {inShort}: {port.arityText}
          </span>
        ))}
        <span className="io-badge out" style={{ color: output.textColor }}>
          {outShort}: {output.label}
        </span>
      </div>
    </button>
  );
};

/** The Events category's only entry: the canvas' always-present terminal, not a draggable IR block. */
export const EventRow: FC = () => {
  const { t } = useTranslation();
  const label = t('builder.blocks.model_output.label', { defaultValue: 'On My Turn' });
  const description = t('builder.blocks.model_output.description', { defaultValue: OUTPUT_NODE_INFO.description });
  const decider = t('builder.ports.selector', { defaultValue: PORT_INFO.selector.label });

  return (
    <div className="palette-item event">
      <span className="palette-item-title">{label}</span>
      <div className="palette-item-desc">{description}</div>
      <div className="palette-badges">
        <span className="io-badge" style={{ color: PORT_INFO.selector.textColor }}>
          {t('builder.ports.inShort', { defaultValue: 'IN' })}:{' '}
          {t('builder.ports.arityRequired', { type: decider, defaultValue: `Required · 1 ${decider}` })}
        </span>
      </div>
    </div>
  );
};
