import { useRef } from 'react';
import type { FC, ReactNode } from 'react';
import type { IrModel } from '@ultimate-tricki/types';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { useBuilderValidation } from '@/hooks/useBuilderValidation';
import { useBlockPlacement } from '@/hooks/useBlockPlacement';
import { usePaletteDrag } from '@/hooks/usePaletteDrag';
import { BlockPalette } from './BlockPalette';
import { BuilderCanvas } from './BuilderCanvas';
import { BuilderToolbar } from './BuilderToolbar';
import { ValidationPanel } from './ValidationPanel';

export interface BuilderWorkspaceProps {
  onBack: () => void;
  /** Called with the valid, unsigned IR when Save is clicked. Persistence/signing is the caller's job. */
  onSave?: (ir: IrModel) => void;
  /** Extra toolbar actions (e.g. "Play against this model"). */
  toolbarActions?: ReactNode;
}

/** Palette + canvas + validation. Must be rendered under <ReactFlowProvider>. */
export const BuilderWorkspace: FC<BuilderWorkspaceProps> = ({ onBack, onSave, toolbarActions }) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const modelName = useAiBuilderStore((s) => s.modelName);
  const setModelName = useAiBuilderStore((s) => s.setModelName);
  const reset = useAiBuilderStore((s) => s.reset);
  const { issues, canSave, ir, invalidNodeIds } = useBuilderValidation();
  const { dropAt, addAtFreeSpot, blockCount, isFull } = useBlockPlacement(canvasRef);
  const { drag, startDrag, wasDrag } = usePaletteDrag(dropAt);

  return (
    <div className="builder-page fade-in">
      <BuilderToolbar
        name={modelName}
        onNameChange={setModelName}
        canSave={canSave}
        onSave={() => ir && onSave?.(ir)}
        onClear={reset}
        onBack={onBack}
      >
        {toolbarActions}
      </BuilderToolbar>
      <div className="builder-body">
        <BlockPalette
          blockCount={blockCount}
          isFull={isFull}
          drag={drag}
          onAdd={addAtFreeSpot}
          onPointerDown={startDrag}
          wasDrag={wasDrag}
        />
        <div className="builder-main">
          <BuilderCanvas ref={canvasRef} invalidNodeIds={invalidNodeIds} />
          <ValidationPanel issues={issues} canSave={canSave} />
        </div>
      </div>
    </div>
  );
};
