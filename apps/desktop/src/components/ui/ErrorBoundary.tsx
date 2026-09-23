// ErrorBoundary.tsx — Catches render/lifecycle errors in a subtree and shows a
// recoverable fallback instead of letting React unmount the whole window.

import { Component, type ErrorInfo, type ReactElement, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** When this value changes (e.g. the active screen), a caught error is cleared. */
  resetKey?: unknown;
  /** Shows a "go home" action when provided. */
  onHome?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

interface FallbackProps {
  onRetry: () => void;
  onHome?: () => void;
}

function ErrorFallback({ onRetry, onHome }: FallbackProps): ReactElement {
  const { t } = useTranslation();
  return (
    <div role="alert" style={{ flex: 1, height: '100%', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card" style={{ maxWidth: 420, padding: 24, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', textAlign: 'center' }}>
        <Icon name="info" size={22} />
        <div className="t-h2">{t('common.errorTitle')}</div>
        <div className="t-cap">{t('common.errorBody')}</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <button type="button" className="btn primary sm" onClick={onRetry}>{t('common.retry')}</button>
          {onHome && (
            <button type="button" className="btn ghost sm" onClick={onHome}>{t('common.goHome')}</button>
          )}
        </div>
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prev: ErrorBoundaryProps): void {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.reset();
  }

  private reset = (): void => {
    this.setState({ error: null });
  };

  private goHome = (): void => {
    this.reset();
    this.props.onHome?.();
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return <ErrorFallback onRetry={this.reset} onHome={this.props.onHome ? this.goHome : undefined} />;
  }
}
