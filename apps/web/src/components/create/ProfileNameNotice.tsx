'use client';

import { useTranslation } from 'react-i18next';
import type { NameStatus } from '@/hooks/usePlayerName';

interface ProfileNameNoticeProps {
  status: NameStatus;
  onRetry: () => void;
}

/** Explains why online actions are unavailable while the username is unknown. */
export function ProfileNameNotice({ status, onRetry }: ProfileNameNoticeProps): React.ReactElement | null {
  const { t } = useTranslation();
  if (status === 'ready') return null;
  return (
    <div className="row t-cap" role="status" style={{ gap: 8, marginTop: 10 }}>
      <span>{status === 'failed' ? t('auth.profileFailed') : t('auth.profileLoading')}</span>
      {status === 'failed' && <button type="button" className="btn ghost sm" onClick={onRetry}>{t('common.retry')}</button>}
    </div>
  );
}
