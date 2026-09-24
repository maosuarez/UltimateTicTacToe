import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { IrPortType } from '@ultimate-tricki/types';
import { PORT_INFO } from '@/config/aiBlocks';
import { Icon } from '@/components/ui';

export interface PaletteRailProps {
  blockCount: number;
  maxBlocks: number;
  onExpand: () => void;
  /** Expands the palette already filtered to one output type. */
  onExpandType: (type: IrPortType) => void;
}

const TYPES: readonly IrPortType[] = ['selector', 'scorer', 'condition', 'evaluator', 'move_check'];

/** Collapsed palette: a thin rail with an expand button and one shortcut per block type. */
export const PaletteRail: FC<PaletteRailProps> = ({ blockCount, maxBlocks, onExpand, onExpandType }) => {
  const { t } = useTranslation();
  const expandLabel = t('builder.palette.expand', { defaultValue: 'Show blocks' });
  return (
    <div className="palette-rail">
      <button className="btn ghost icon palette-rail-btn" aria-label={expandLabel} title={expandLabel} onClick={onExpand}>
        <Icon name="chev-r" size={16} />
      </button>
      {TYPES.map((type) => {
        const label = t(`builder.ports.${type}Plural`, { defaultValue: PORT_INFO[type].plural });
        return (
          <button key={type} className="btn ghost icon palette-rail-btn" aria-label={label} title={label} onClick={() => onExpandType(type)}>
            <span className={`port-shape ${type}`} />
          </button>
        );
      })}
      <span className="palette-rail-count t-mono" title={`${blockCount}/${maxBlocks}`}>
        {blockCount}
      </span>
    </div>
  );
};
