import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { PaletteGroup } from '@/config/aiBlocks';
import { Icon } from '@/components/ui';
import { EventRow, PaletteBlockItem } from './PaletteItem';
import type { DraggableProps } from './PaletteItem';

/** Output type of a category's blocks (drives its accent color); 'event' for the Model Output row. */
function categoryTone(group: PaletteGroup): string {
  const first = group.blocks[0];
  return first === undefined || first === 'model_output' ? 'event' : IR_NODE_SPECS[first].output;
}

/** One collapsible palette category; its blocks flow into as many columns as the palette width allows. */
export const PaletteCategory: FC<DraggableProps & { group: PaletteGroup; open: boolean; onToggle: () => void }> = ({
  group,
  open,
  onToggle,
  ...drag
}) => {
  const { t } = useTranslation();
  const categoryLabel = t(`builder.categories.${group.key}`, { defaultValue: group.label });

  return (
    <div className={`palette-category ${categoryTone(group)}`}>
      <button className="palette-category-head" aria-expanded={open} onClick={onToggle}>
        <Icon name="chev-r" size={12} className={`palette-chevron${open ? ' open' : ''}`} />
        <span className="t-tag">{categoryLabel}</span>
        <span className="palette-count">{group.blocks.length}</span>
      </button>
      {open && (
        <div className="palette-category-body">
          {group.blocks.map((kind) =>
            kind === 'model_output' ? (
              <EventRow key={kind} />
            ) : (
              <PaletteBlockItem key={kind} type={kind} {...drag} />
            ),
          )}
        </div>
      )}
    </div>
  );
};
