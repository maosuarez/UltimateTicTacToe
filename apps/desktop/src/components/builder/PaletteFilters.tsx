import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { PORT_INFO } from '@/config/aiBlocks';
import { Icon, RadioCard } from '@/components/ui';
import type { PaletteFilter, PaletteTypeFilter } from '@/utils/aiBuilderPalette';

export interface PaletteFiltersProps {
  filter: PaletteFilter;
  onChange: (filter: PaletteFilter) => void;
}

const TYPES: readonly PaletteTypeFilter[] = ['all', 'selector', 'scorer', 'condition', 'evaluator', 'move_check'];

/** Search box + output-type chips (All / Deciders / Scorers / Questions / Evaluators / Move Checks) above the palette. */
export const PaletteFilters: FC<PaletteFiltersProps> = ({ filter, onChange }) => {
  const { t } = useTranslation();
  const chipLabel = (type: PaletteTypeFilter): string =>
    type === 'all'
      ? t('builder.palette.filterAll', { defaultValue: 'All' })
      : t(`builder.ports.${type}Plural`, { defaultValue: PORT_INFO[type].plural });

  return (
    <div className="palette-filters">
      <div className="palette-search">
        <Icon name="search" size={13} />
        <input
          className="input"
          type="search"
          value={filter.query}
          aria-label={t('builder.actions.searchPlaceholder', { defaultValue: 'Search blocks...' })}
          placeholder={t('builder.actions.searchPlaceholder', { defaultValue: 'Search blocks...' })}
          onChange={(e) => onChange({ ...filter, query: e.target.value })}
        />
      </div>
      <div className="palette-type-chips" role="radiogroup" aria-label={t('builder.palette.filterByType', { defaultValue: 'Filter by output' })}>
        {TYPES.map((type) => (
          <RadioCard
            key={type}
            name="palette-type"
            label={chipLabel(type)}
            checked={filter.type === type}
            onSelect={() => onChange({ ...filter, type })}
            className={`palette-type-chip ${type}${filter.type === type ? ' on' : ''}`}
          >
            {type !== 'all' && <span className={`port-shape ${type}`} />}
            {chipLabel(type)}
          </RadioCard>
        ))}
      </div>
    </div>
  );
};
