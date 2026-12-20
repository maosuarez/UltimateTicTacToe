'use client';

// ErrorFallback.tsx — Recoverable fallback card rendered by the route error
// boundaries (app/error.tsx, app/global-error.tsx) instead of a blank page.

import { useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';

interface ErrorFallbackProps {
  error: Error & { digest?: string };
  onRetry: () => void;
}

export function ErrorFallback({ error, onRetry }: ErrorFallbackProps): React.ReactElement {
  const { t } = useTranslation();
  useEffect(() => {
    console.error('[ErrorBoundary]', error);
  }, [error]);

  return (
    <div role="alert" style={{ flex: 1, height: '100%', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card" style={{ maxWidth: 420, padding: 24, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', textAlign: 'center' }}>
        <Icon name="x" size={22} />
        <h1 className="t-h2">{t('common.errorTitle')}</h1>
        <div className="t-cap">{t('common.errorBody')}</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <button type="button" className="btn primary sm" onClick={onRetry}>{t('common.retry')}</button>
          <Link href="/" className="btn ghost sm">{t('common.goHome')}</Link>
        </div>
      </div>
    </div>
  );
}
