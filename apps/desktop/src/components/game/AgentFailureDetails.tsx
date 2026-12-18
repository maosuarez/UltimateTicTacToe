import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { AgentFailure } from '@/types/agent.types';

interface AgentFailureDetailsProps {
  failure: AgentFailure;
}

/** Why the agent lost by failing to move, with its captured output when there is any. */
export const AgentFailureDetails: FC<AgentFailureDetailsProps> = ({ failure }) => {
  const { t } = useTranslation();
  return (
    <div role="alert" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700 }}>{t(`agentFailure.kinds.${failure.kind}`)}</div>
      <div className="t-cap" style={{ marginTop: 4, overflowWrap: 'anywhere' }}>{failure.message}</div>
      {failure.stderrTail && (
        <details style={{ marginTop: 8 }}>
          <summary className="t-cap" style={{ cursor: 'pointer' }}>{t('agentFailure.output')}</summary>
          <pre style={{ margin: '8px 0 0', maxHeight: 160, overflow: 'auto', fontSize: 11, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {failure.stderrTail}
          </pre>
        </details>
      )}
    </div>
  );
};
