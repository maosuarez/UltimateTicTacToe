import type { FC } from 'react';
import type { ScreenName } from '@ultimate-tricki/types';
import { BuilderActions } from '@/components/builder/BuilderActions';
import { useSaveModel } from '@/hooks/useSaveModel';
import { AiBuilderPage } from './AiBuilderPage';

/**
 * AiBuilderPage wired to saving (sign, hash, register, store locally) and
 * test-play. The canvas itself lives in aiBuilderStore, so leaving for a test
 * game and coming back restores it untouched.
 */
export const AiBuilderScreen: FC<{ navigate: (screen: ScreenName) => void }> = ({ navigate }) => {
  const { status, save, retry } = useSaveModel();
  return (
    <AiBuilderPage
      navigate={navigate}
      // The hook recompiles the canvas with `signed_by`, so the unsigned IR
      // the toolbar passes is not needed.
      onSave={() => void save()}
      toolbarActions={<BuilderActions navigate={navigate} status={status} onRetry={() => void retry()} />}
    />
  );
};
