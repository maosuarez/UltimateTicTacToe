import type { FC } from 'react';
import { Icon } from '@/components/ui';
import type { ModelIrSummary } from '@/utils/modelIrSummary';

export interface AgentDetailCardProps {
  name: string;
  hashFull: string;
  authorName: string;
  summary: ModelIrSummary | null;
  loading: boolean;
  /** Already translated, safe to show. */
  error: string | null;
  onRetry?: () => void;
  selectable: boolean;
  selected: boolean;
  /** Why "Select for Tournament" is unavailable; shown instead of the button. */
  disabledReason: string | null;
  onSelect: (() => void) | null;
}

/** Inspection card for the model currently picked in AgentExplorer. */
export const AgentDetailCard: FC<AgentDetailCardProps> = ({
  name,
  hashFull,
  authorName,
  summary,
  loading,
  error,
  onRetry,
  selectable,
  selected,
  disabledReason,
  onSelect,
}) => (
  <div className="card agent-detail" data-testid="agent-detail-card">
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <div className="t-h3">{name}</div>
      <span className="t-mono muted" title={hashFull}>
        #{hashFull.slice(0, 8)}
      </span>
    </div>
    <div className="muted t-cap">By {authorName}</div>

    {loading && <div className="muted">Loading architecture...</div>}
    {error !== null && (
      <div className="tournament-alert err" role="alert">
        <Icon name="x" size={14} /> {error}
        {onRetry && <button className="btn ghost sm" onClick={onRetry} style={{ marginLeft: 8 }}>Retry</button>}
      </div>
    )}
    {!loading && error === null && summary !== null && (
      <div className="muted">
        Version {summary.version} · {summary.nodeCount} node{summary.nodeCount === 1 ? '' : 's'} · Decider:{' '}
        {summary.rootLabel}
      </div>
    )}
    {!loading && error === null && summary === null && <div className="muted">Architecture summary unavailable.</div>}

    {selectable && onSelect !== null ? (
      <button className="btn primary sm" disabled={selected} onClick={onSelect}>
        <Icon name="check" size={12} /> {selected ? 'Selected' : 'Select for Tournament'}
      </button>
    ) : (
      disabledReason !== null && <div className="t-cap muted">{disabledReason}</div>
    )}
  </div>
);
