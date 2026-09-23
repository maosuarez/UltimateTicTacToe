import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useTestBrain } from '@/hooks/useTestBrain';
import { AstDebugPanel } from './AstDebugPanel';
import { LabMiniMatch } from './LabMiniMatch';

export interface LabPanelProps {
  blueColor: string;
  redColor: string;
  onClose: () => void;
}

/**
 * Collapsible test panel on the builder's right: live "Test Brain" mini-match
 * and the AST debug view. Owns the test run, so closing the panel (unmount)
 * stops any match in progress.
 */
export const LabPanel: FC<LabPanelProps> = ({ blueColor, redColor, onClose }) => {
  const { t } = useTranslation();
  const testBrain = useTestBrain();
  return (
    <aside className="lab-side fade-in" aria-label={t('builder.lab.title', { defaultValue: 'Test lab' })}>
      <LabMiniMatch
        game={testBrain.game}
        status={testBrain.status}
        moveNumber={testBrain.moveNumber}
        result={testBrain.result}
        disabledReason={testBrain.disabledReason}
        onStart={testBrain.start}
        onStop={testBrain.stop}
        onClose={onClose}
        blueColor={blueColor}
        redColor={redColor}
      />
      <AstDebugPanel />
    </aside>
  );
};
