'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, LoadFailed } from '@/components/ui';
import type { ErrorKey } from '@/utils/errorMessage';

interface ProfileLoadStateProps {
  loading: boolean;
  error: ErrorKey;
  onRetry: () => void;
  onBack: () => void;
  backLabel: string;
}

/** Loading, or a failed profile load with Retry and a way back. */
export function ProfileLoadState({ loading, error, onRetry, onBack, backLabel }: ProfileLoadStateProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="fade-in" style={{ display: 'grid', placeItems: 'center', height: '100%' }}>
      {loading ? (
        <div className="t-cap" style={{ color: 'var(--text-3)' }}>{t('profile.loadingProfile')}</div>
      ) : (
        <div style={{ textAlign: 'center' as const }}>
          <LoadFailed error={error} onRetry={onRetry} compact />
          <button className="btn ghost sm" onClick={onBack}>
            <Icon name="arrow-l" size={13}/> {backLabel}
          </button>
        </div>
      )}
    </div>
  );
}
