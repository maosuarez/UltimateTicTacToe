import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Background, Controls, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import '@/styles/builder.css';
import { useSettingsStore } from '@/stores/settingsStore';
import { Icon } from '@/components/ui';
import { useBuilderCanvas } from '@/hooks/useBuilderCanvas';
import { issueText } from '@/utils/aiBuilderIssues';
import { BlockNode } from './BlockNode';
import { BuilderEdge } from './BuilderEdge';
import { OutputNode } from './OutputNode';

// Defined once, outside the component, so xyflow does not re-create node renderers.
// Keys avoid xyflow's built-in 'default'/'input'/'output' types, which carry their own styling.
const nodeTypes = { builderBlock: BlockNode, builderOutput: OutputNode };
const edgeTypes = { builderEdge: BuilderEdge };

export interface BuilderCanvasProps {
  invalidNodeIds: ReadonlySet<string>;
}

/** The xyflow canvas bound to aiBuilderStore. The ref points at the canvas container (used for drop hit-testing). */
export const BuilderCanvas = forwardRef<HTMLDivElement, BuilderCanvasProps>(({ invalidNodeIds }, ref) => {
  const { t } = useTranslation();
  const theme = useSettingsStore((s) => s.theme);
  const canvas = useBuilderCanvas(invalidNodeIds);

  return (
    <div className="builder-canvas" ref={ref}>
      <ReactFlow
        nodes={canvas.flowNodes}
        edges={canvas.flowEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        colorMode={theme}
        defaultViewport={canvas.initialViewport}
        minZoom={0.3}
        maxZoom={1.5}
        deleteKeyCode={['Backspace', 'Delete']}
        onNodesChange={canvas.onNodesChange}
        onEdgesChange={canvas.onEdgesChange}
        onConnect={canvas.onConnect}
        onConnectEnd={canvas.onConnectEnd}
        isValidConnection={canvas.isValidConnection}
        onMoveEnd={canvas.onMoveEnd}
      >
        <Background gap={22} />
        <Controls showInteractive={false} />
      </ReactFlow>
      {canvas.notice && (
        <div className="builder-notice" role="alert">
          <span>{issueText(t, canvas.notice)}</span>
          <button className="btn ghost icon" style={{ width: 22, height: 22, padding: 0 }} aria-label={t('builder.actions.dismiss')} onClick={canvas.dismissNotice}>
            <Icon name="x" size={12} />
          </button>
        </div>
      )}
    </div>
  );
});
BuilderCanvas.displayName = 'BuilderCanvas';
