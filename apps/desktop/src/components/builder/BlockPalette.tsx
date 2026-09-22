import type { FC, PointerEvent as ReactPointerEvent } from 'react';
import { IR_LIMITS, IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { IrNodeType } from '@ultimate-tricki/types';
import { BLOCK_INFO, OUTPUT_NODE_INFO, PALETTE_GROUPS } from '@/config/aiBlocks';
import type { PaletteGroup } from '@/config/aiBlocks';
import { Icon } from '@/components/ui';
import { usePaletteCollapse } from '@/hooks/usePaletteCollapse';
import type { PaletteDragState } from '@/hooks/usePaletteDrag';

export interface BlockPaletteProps {
  blockCount: number;
  isFull: boolean;
  drag: PaletteDragState | null;
  onAdd: (type: IrNodeType) => void;
  onPointerDown: (type: IrNodeType, e: ReactPointerEvent) => void;
  /** True while the click event belongs to a drag release. */
  wasDrag: () => boolean;
}

interface DraggableProps {
  isFull: boolean;
  onAdd: (type: IrNodeType) => void;
  onPointerDown: (type: IrNodeType, e: ReactPointerEvent) => void;
  wasDrag: () => boolean;
}

const PaletteBlockItem: FC<DraggableProps & { type: IrNodeType }> = ({ type, isFull, onAdd, onPointerDown, wasDrag }) => {
  const info = BLOCK_INFO[type];
  const output = IR_NODE_SPECS[type].output;
  return (
    <button
      className={`palette-item ${output}`}
      disabled={isFull}
      onPointerDown={(e) => onPointerDown(type, e)}
      onClick={() => !wasDrag() && onAdd(type)}
    >
      <div className="row" style={{ gap: 6 }}>
        <span className={`port-shape ${output}`} />
        <span className="palette-item-title">{info.label}</span>
      </div>
      <div className="palette-item-desc">{info.description}</div>
    </button>
  );
};

/** The Events category's only entry: the canvas' always-present terminal, not a draggable IR block. */
const EventRow: FC = () => (
  <div className="palette-item event">
    <span className="palette-item-title">On My Turn</span>
    <div className="palette-item-desc">{OUTPUT_NODE_INFO.description}</div>
  </div>
);

const PaletteCategory: FC<DraggableProps & { group: PaletteGroup; open: boolean; onToggle: () => void }> = ({
  group,
  open,
  onToggle,
  ...drag
}) => (
  <div className="palette-category">
    <button className="palette-category-head" aria-expanded={open} onClick={onToggle}>
      <Icon name="chev-r" size={12} className={`palette-chevron${open ? ' open' : ''}`} />
      <span className="t-tag">{group.label}</span>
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

export const BlockPalette: FC<BlockPaletteProps> = ({ blockCount, isFull, drag, onAdd, onPointerDown, wasDrag }) => {
  const { isOpen, toggle } = usePaletteCollapse();
  return (
    <aside className="builder-palette" aria-label="Block palette">
      <div className="t-h3">Blocks</div>
      <div className="t-cap">
        Drag a block onto the canvas, or click it. {blockCount}/{IR_LIMITS.maxNodes} used.
      </div>
      {PALETTE_GROUPS.map((group) => (
        <PaletteCategory
          key={group.key}
          group={group}
          open={isOpen(group.key)}
          onToggle={() => toggle(group.key)}
          isFull={isFull}
          onAdd={onAdd}
          onPointerDown={onPointerDown}
          wasDrag={wasDrag}
        />
      ))}
      {drag && (
        <div className="palette-ghost" style={{ left: drag.x, top: drag.y }}>{BLOCK_INFO[drag.type].label}</div>
      )}
    </aside>
  );
};
