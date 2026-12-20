import React from 'react';
import { EmptyIllustration, type EmptyKind } from './EmptyIllustration';

export interface EmptyAction {
  label: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}

interface EmptyStateProps {
  kind: EmptyKind;
  title: string;
  body?: string;
  actions?: EmptyAction[];
  /** Smaller layout for cards and the sidebar. */
  compact?: boolean;
  /** Compact, but with the picture above the text (narrow sidebar). */
  stacked?: boolean;
  /** Heading level under the page's h1; 0 renders plain text (sidebar). */
  headingLevel?: 0 | 2 | 3 | 4;
  /** Polite status text under the actions, e.g. "Copied". */
  note?: string;
  testId?: string;
}

export function EmptyState({ kind, title, body, actions = [], compact = false, stacked = false, headingLevel = 2, note, testId }: EmptyStateProps): React.ReactElement {
  const Heading = headingLevel === 0 ? 'p' : (`h${headingLevel}` as 'h2' | 'h3' | 'h4');
  return (
    <div className={`empty-state${compact ? ' compact' : ''}${stacked ? ' stacked' : ''}`} data-testid={testId}>
      <EmptyIllustration kind={kind} />
      <div className="es-text">
        <Heading className="es-title">{title}</Heading>
        {body && <p className="es-body">{body}</p>}
        {actions.length > 0 && (
          <div className="es-acts">
            {actions.map((a) => (
              <button key={a.label} type="button" className={`btn${a.primary ? ' primary' : ''}${compact ? ' sm' : ''}`} onClick={a.onClick} disabled={a.disabled}>
                {a.label}
              </button>
            ))}
          </div>
        )}
        <div className="es-note" role="status" aria-live="polite">{note}</div>
      </div>
    </div>
  );
}
