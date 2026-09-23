import type { FC, ReactNode } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import type { IrModel, ScreenName } from '@ultimate-tricki/types';
import { BuilderWorkspace } from '@/components/builder/BuilderWorkspace';

export interface AiBuilderPageProps {
  navigate: (screen: ScreenName) => void;
  /** Receives the valid, unsigned IR when the user clicks Save. */
  onSave?: (ir: IrModel) => void;
  /** Extra toolbar actions, rendered before Save. */
  toolbarActions?: ReactNode;
}

// Canvas state lives in aiBuilderStore, so it survives navigating away and back.
export const AiBuilderPage: FC<AiBuilderPageProps> = ({ navigate, onSave, toolbarActions }) => (
  <ReactFlowProvider>
    <BuilderWorkspace onBack={() => navigate('home')} navigate={navigate} onSave={onSave} toolbarActions={toolbarActions} />
  </ReactFlowProvider>
);
