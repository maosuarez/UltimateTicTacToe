import { useState, useRef } from 'react';
import type { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useReactFlow } from '@xyflow/react';
import type { IrModel, ScreenName } from '@ultimate-tricki/types';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { useBuilderValidation } from '@/hooks/useBuilderValidation';
import { useBlockPlacement } from '@/hooks/useBlockPlacement';
import { usePaletteDrag } from '@/hooks/usePaletteDrag';
import { useModelLibrary } from '@/hooks/useModelLibrary';
import { DEMO_MODEL_NAME, createDemoModel } from '@/utils/aiBuilderGraph';
import { BlockPalette } from './BlockPalette';
import { BuilderCanvas } from './BuilderCanvas';
import { BuilderToolbar } from './BuilderToolbar';
import { ModelLibraryModal } from './ModelLibraryModal';
import { ValidationPanel } from './ValidationPanel';

export interface BuilderWorkspaceProps {
  onBack: () => void;
  /** Used by the model library to start a game against a saved model. */
  navigate: (screen: ScreenName) => void;
  /** Called with the valid, unsigned IR when Save is clicked. Persistence/signing is the caller's job. */
  onSave?: (ir: IrModel) => void;
  /** Extra toolbar actions (e.g. "Play against this model"). */
  toolbarActions?: ReactNode;
  /** Toolbar actions rendered after Save (e.g. the test-lab toggle). */
  toolbarTrailing?: ReactNode;
}

/** Palette + canvas + validation. Must be rendered under <ReactFlowProvider>. */
export const BuilderWorkspace: FC<BuilderWorkspaceProps> = ({ onBack, navigate, onSave, toolbarActions, toolbarTrailing }) => {
  const { t } = useTranslation();
  const { fitView } = useReactFlow();
  const canvasRef = useRef<HTMLDivElement>(null);
  const modelName = useAiBuilderStore((s) => s.modelName);
  const setModelName = useAiBuilderStore((s) => s.setModelName);
  const reset = useAiBuilderStore((s) => s.reset);
  const loadFromIr = useAiBuilderStore((s) => s.loadFromIr);
  const { issues, canSave, ir, invalidNodeIds } = useBuilderValidation();
  const { dropAt, addAtFreeSpot, blockCount, isFull } = useBlockPlacement(canvasRef);
  const { drag, startDrag, wasDrag } = usePaletteDrag(dropAt);
  const library = useModelLibrary(navigate);
  const [libraryOpen, setLibraryOpen] = useState(false);

  return (
    <div className="builder-page fade-in">
      <BuilderToolbar
        name={modelName}
        onNameChange={setModelName}
        canSave={canSave}
        onSave={() => ir && onSave?.(ir)}
        onClear={reset}
        onBack={onBack}
        onOpenLibrary={() => setLibraryOpen(true)}
        hasBlocks={blockCount > 0}
        trailing={toolbarTrailing}
        onLoadDemo={() => {
          loadFromIr(createDemoModel(t('builder.guide.demoName', { defaultValue: DEMO_MODEL_NAME })));
          // Auto-layout places leaves left of the origin; frame them once xyflow has measured the nodes.
          window.setTimeout(() => void fitView({ padding: 0.2, duration: 200 }), 50);
        }}
      >
        {toolbarActions}
      </BuilderToolbar>
      <ModelLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        models={library.models}
        hasBlocks={blockCount > 0}
        onOpen={library.open}
        onPlay={library.play}
        onDelete={library.remove}
      />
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
