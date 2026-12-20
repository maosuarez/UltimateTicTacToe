import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ErrorKey } from '@/utils/errorMessage';

interface LoadFailedProps {
  error: ErrorKey;
  onRetry: () => void;
  /** Tighter padding for a card instead of a whole page. */
  compact?: boolean;
}

/** Short readable message plus a Retry that refetches; never raw error text. */
export function LoadFailed({ error, onRetry, compact = false }: LoadFailedProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', padding: compact ? '12px 0' : 32 }}
    >
      <span className="t-cap" style={{ color: 'var(--danger-text)' }}>{t(error)}</span>
      <button type="button" className="btn sm" onClick={onRetry}>{t('common.retry')}</button>
    </div>
  );
}
