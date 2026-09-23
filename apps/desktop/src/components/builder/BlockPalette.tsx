import { useState } from 'react';
import type { FC, PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { IR_LIMITS } from '@ultimate-tricki/types';
import type { IrNodeType } from '@ultimate-tricki/types';
import type { BuilderNodeKind } from '@/types/aiBuilder.types';
import { BLOCK_INFO, OUTPUT_NODE_INFO, PALETTE_GROUPS } from '@/config/aiBlocks';
import { Icon } from '@/components/ui';
import { usePaletteCollapse } from '@/hooks/usePaletteCollapse';
import { usePaletteLayout } from '@/hooks/usePaletteLayout';
import type { PaletteDragState } from '@/hooks/usePaletteDrag';
import { filterPaletteGroups } from '@/utils/aiBuilderPalette';
import type { PaletteFilter } from '@/utils/aiBuilderPalette';
import { PaletteCategory } from './PaletteCategory';
import { PaletteFilters } from './PaletteFilters';
import { PaletteRail } from './PaletteRail';

export interface BlockPaletteProps {
  blockCount: number;
  isFull: boolean;
  drag: PaletteDragState | null;
  onAdd: (type: IrNodeType) => void;
  onPointerDown: (type: IrNodeType, e: ReactPointerEvent) => void;
  /** True while the click event belongs to a drag release. */
  wasDrag: () => boolean;
}

export const BlockPalette: FC<BlockPaletteProps> = ({ blockCount, isFull, drag, onAdd, onPointerDown, wasDrag }) => {
  const { t } = useTranslation();
  const { isOpen, toggle } = usePaletteCollapse();
  const [filter, setFilter] = useState<PaletteFilter>({ query: '', type: 'all' });
  const layout = usePaletteLayout();
  const filtering = filter.query.trim() !== '' || filter.type !== 'all';
  const textOf = (kind: BuilderNodeKind): string =>
    kind === 'model_output'
      ? `${t('builder.blocks.model_output.label', { defaultValue: OUTPUT_NODE_INFO.label })} ${t('builder.blocks.model_output.description', { defaultValue: OUTPUT_NODE_INFO.description })}`
      : `${t(`builder.blocks.${kind}.label`, { defaultValue: BLOCK_INFO[kind].label })} ${t(`builder.blocks.${kind}.description`, { defaultValue: BLOCK_INFO[kind].description })}`;
  const groups = filterPaletteGroups(PALETTE_GROUPS, filter, textOf);

  const paletteLabel = t('builder.paletteTitle', { defaultValue: 'Blocks' });
  const ghost = drag && (
    <div className="palette-ghost" style={{ left: drag.x, top: drag.y }}>
      {t(`builder.blocks.${drag.type}.label`, { defaultValue: BLOCK_INFO[drag.type].label })}
    </div>
  );

  if (layout.collapsed) {
    return (
      <aside className="builder-palette-shell collapsed" aria-label={paletteLabel}>
        <PaletteRail
          blockCount={blockCount}
          maxBlocks={IR_LIMITS.maxNodes}
          onExpand={layout.toggleCollapsed}
          onExpandType={(type) => {
            setFilter({ query: '', type });
            layout.toggleCollapsed();
          }}
        />
        {ghost}
      </aside>
    );
  }

  const collapseLabel = t('builder.palette.collapse', { defaultValue: 'Hide blocks' });
  return (
    <aside
      className={`builder-palette-shell${layout.resizing ? ' resizing' : ''}`}
      style={{ width: layout.width }}
      aria-label={paletteLabel}
    >
      <div className="builder-palette">
        <div className="palette-head">
          <div className="t-h3">{paletteLabel}</div>
          <span className="palette-usage t-mono">{blockCount}/{IR_LIMITS.maxNodes}</span>
          <button className="btn ghost icon" style={{ width: 26, height: 26, padding: 0 }} aria-label={collapseLabel} title={collapseLabel} onClick={layout.toggleCollapsed}>
            <Icon name="panels-left" size={15} />
          </button>
        </div>
        <div className="t-cap">
          {t('builder.paletteSubtitle', {
            count: blockCount,
            max: IR_LIMITS.maxNodes,
            defaultValue: `Drag a block onto the canvas, or click it. ${blockCount}/${IR_LIMITS.maxNodes} used.`,
          })}
        </div>
        <PaletteFilters filter={filter} onChange={setFilter} />
        {groups.length === 0 && (
          <div className="t-cap palette-empty">{t('builder.palette.noResults', { defaultValue: 'No blocks match.' })}</div>
        )}
        {groups.map((group) => (
          <PaletteCategory
            key={group.key}
            group={group}
            open={filtering || isOpen(group.key)}
            onToggle={() => toggle(group.key)}
            isFull={isFull}
            onAdd={onAdd}
            onPointerDown={onPointerDown}
            wasDrag={wasDrag}
          />
        ))}
      </div>
      <div
        className="palette-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={layout.width}
        aria-label={t('builder.palette.resize', { defaultValue: 'Resize block palette' })}
        title={t('builder.palette.resizeHint', { defaultValue: 'Drag to resize · double-click to reset' })}
        tabIndex={0}
        onPointerDown={layout.onResizeStart}
        onDoubleClick={layout.resetWidth}
        onKeyDown={layout.onResizeKey}
      />
      {ghost}
    </aside>
  );
};

