import type { FC } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import type { ScreenName } from '@ultimate-tricki/types';
import { BuilderWorkspace } from '@/components/builder/BuilderWorkspace';
import { BuilderActions } from '@/components/builder/BuilderActions';
import { LabMiniMatch } from '@/components/builder/LabMiniMatch';
import { AstDebugPanel } from '@/components/builder/AstDebugPanel';
import { useSaveModel } from '@/hooks/useSaveModel';
import { useTestBrain } from '@/hooks/useTestBrain';
import '@/styles/builder.css';

export interface AILaboratoryPageProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
}

/**
 * AI Laboratory: the builder canvas + palette (left, reused verbatim from
 * AiBuilderPage) alongside a live "Test Brain" mini-match and the AST debug
 * panel (right). Canvas state lives in aiBuilderStore, so it survives
 * navigating away and back, same as the plain AI Builder screen.
 */
export const AILaboratoryPage: FC<AILaboratoryPageProps> = ({ navigate, blueColor, redColor }) => {
  const { status, save, retry } = useSaveModel();
  const testBrain = useTestBrain();

  return (
    <ReactFlowProvider>
      <div className="lab-page fade-in">
        <BuilderWorkspace
          onBack={() => navigate('home')}
          navigate={navigate}
          onSave={() => void save()}
          toolbarActions={<BuilderActions navigate={navigate} status={status} onRetry={() => void retry()} />}
        />
        <aside className="lab-side" aria-label="AI Laboratory test panel">
          <LabMiniMatch
            game={testBrain.game}
            status={testBrain.status}
            moveNumber={testBrain.moveNumber}
            result={testBrain.result}
            disabledReason={testBrain.disabledReason}
            onStart={testBrain.start}
            onStop={testBrain.stop}
            blueColor={blueColor}
            redColor={redColor}
          />
          <AstDebugPanel />
        </aside>
      </div>
    </ReactFlowProvider>
  );
};
