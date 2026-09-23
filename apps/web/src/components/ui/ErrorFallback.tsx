'use client';

// ErrorFallback.tsx — Recoverable fallback card rendered by the route error
// boundaries (app/error.tsx, app/global-error.tsx) instead of a blank page.

import { useEffect } from 'react';
import Link from 'next/link';
import Icon from './Icon';

interface ErrorFallbackProps {
  error: Error & { digest?: string };
  onRetry: () => void;
}

export function ErrorFallback({ error, onRetry }: ErrorFallbackProps): React.ReactElement {
  useEffect(() => {
    console.error('[ErrorBoundary]', error);
  }, [error]);

  return (
    <div role="alert" style={{ flex: 1, height: '100%', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card" style={{ maxWidth: 420, padding: 24, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', textAlign: 'center' }}>
        <Icon name="x" size={22} />
        <div className="t-h2">Something went wrong</div>
        <div className="t-cap">This view hit an unexpected error. The rest of the app is still working.</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <button type="button" className="btn primary sm" onClick={onRetry}>Retry</button>
          <Link href="/" className="btn ghost sm">Go to home</Link>
        </div>
      </div>
    </div>
  );
}
