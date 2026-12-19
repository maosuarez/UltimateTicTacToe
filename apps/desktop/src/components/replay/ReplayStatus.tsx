import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../ui';

interface ReplayStatusProps {
  message: string;
  tone?: 'error';
  onBack: () => void;
  /** Offered next to Back when the failure can be retried. */
  onRetry?: () => void;
}

/** A full-page notice with a way out; used when there is nothing to step through. */
export const ReplayStatus: FC<ReplayStatusProps> = ({ message, tone, onBack, onRetry }) => {
  const { t } = useTranslation();
  return (
    <div
      className="fade-in"
      role={tone === 'error' ? 'alert' : 'status'}
      style={{ padding: 28, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}
    >
      <div className="t-cap" style={{ color: tone === 'error' ? 'var(--danger-text)' : 'var(--text-3)', textAlign: 'center' }}>{message}</div>
      <div className="row" style={{ gap: 8 }}>
        {onRetry && <button className="btn sm" onClick={onRetry}>{t('common.retry')}</button>}
        <button className="btn ghost sm" onClick={onBack}>
          <Icon name="arrow-l" size={13} /> {t('replayPage.back')}
        </button>
      </div>
    </div>
  );
};
