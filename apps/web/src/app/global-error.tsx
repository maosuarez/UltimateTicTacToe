'use client';

// Top-level error boundary: catches errors thrown by the root layout itself
// (AuthGuard, Sidebar) so the window never ends up blank.

import { ErrorFallback } from '@/components/ui/ErrorFallback';
import i18n from '@/services/i18n';
import './globals.css';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang={i18n.language}>
      <body>
        <div className="app is-fullscreen">
          <ErrorFallback error={error} onRetry={reset} />
        </div>
      </body>
    </html>
  );
}
