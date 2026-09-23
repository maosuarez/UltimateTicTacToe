'use client';

// Route-level error boundary: a crash inside a page renders a fallback in the
// main area while the sidebar/layout keeps working. Next resets it on navigation.

import { ErrorFallback } from '@/components/ui/ErrorFallback';

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorFallback error={error} onRetry={reset} />;
}
