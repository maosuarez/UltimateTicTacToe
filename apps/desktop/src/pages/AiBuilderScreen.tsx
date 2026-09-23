import { useState } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ReactFlowProvider } from '@xyflow/react';
import type { ScreenName } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
import { BuilderActions } from '@/components/builder/BuilderActions';
import { BuilderWorkspace } from '@/components/builder/BuilderWorkspace';
import { LabPanel } from '@/components/builder/LabPanel';
import { useSaveModel } from '@/hooks/useSaveModel';
import '@/styles/builder.css';

export interface AiBuilderScreenProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
}

/**
 * AI Builder: palette + canvas wired to saving (sign, hash, register, store
 * locally) and test-play, with the test lab (mini-match + AST debug) as a
 * panel on the right, opened by the flask button next to Save and closed by
 * its own x. Canvas state lives in aiBuilderStore, so it survives navigating
 * away and back.
 */
export const AiBuilderScreen: FC<AiBuilderScreenProps> = ({ navigate, blueColor, redColor }) => {
  const { t } = useTranslation();
  const { status, save, retry } = useSaveModel();
  const [labOpen, setLabOpen] = useState(false);
  const labLabel = t('builder.lab.open', { defaultValue: 'Open test lab' });

  return (
    <ReactFlowProvider>
      <div className="lab-page fade-in">
        <BuilderWorkspace
          onBack={() => navigate('home')}
          navigate={navigate}
          // The hook recompiles the canvas with `signed_by`, so the unsigned IR
          // the toolbar passes is not needed.
          onSave={() => void save()}
          toolbarActions={<BuilderActions navigate={navigate} status={status} onRetry={() => void retry()} />}
          // The toggle hides while the lab is open; the panel's own x closes it.
          toolbarTrailing={
            !labOpen && (
              <button
                className="btn ghost icon lab-toggle"
                style={{ width: 30, height: 30, padding: 0 }}
                aria-label={labLabel}
                title={labLabel}
                onClick={() => setLabOpen(true)}
              >
                <Icon name="flask" size={16} />
              </button>
            )
          }
        />
        {labOpen && <LabPanel blueColor={blueColor} redColor={redColor} onClose={() => setLabOpen(false)} />}
      </div>
    </ReactFlowProvider>
  );
};
