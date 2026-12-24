'use client';

import { useTranslation } from 'react-i18next';
import type { RatingHistory } from '@ultimate-tricki/game-core';
import { LoadFailed } from '@/components/ui';
import { useFormat } from '@/hooks/useFormat';
import type { ErrorKey } from '@/utils/errorMessage';
import { RatingLine } from './RatingLine';

interface RatingCardProps {
  rating: number;
  rank: number | null;
  /** Null without rated matches. */
  history: RatingHistory | null;
  loading: boolean;
  error: ErrorKey | null;
  onRetry: () => void;
}

/** The player's rating and how it got there. */
export function RatingCard({ rating, rank, history, loading, error, onRetry }: RatingCardProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const recent = history?.recent ?? 0;
  const facts = [
    { key: 'rank', value: rank === null ? '—' : `#${format.number(rank)}`, label: t('profile.position') },
    { key: 'best', value: loading || error ? '—' : format.number(history?.best ?? rating), label: t('profile.best') },
  ];
  return (
    <section className="card profile-card" aria-busy={loading}>
      <h2 className="t-h3">{t('profile.ratingProgression')}</h2>
      <div className="rating-now">
        <span className="rating-big">{format.number(rating)}</span>
        {history && (
          <span className="rating-change">
            <b className="t-mono" style={{ color: recent > 0 ? 'var(--green-text)' : recent < 0 ? 'var(--danger-text)' : 'var(--text-2)' }}>{recent > 0 ? `+${recent}` : recent < 0 ? `−${-recent}` : '0'}</b>
            <span className="t-cap">{t('profile.lastMatches', { count: history.recentCount })}</span>
          </span>
        )}
        <div className="rating-facts">
          {facts.map((f) => <div key={f.key}><b className="t-mono">{f.value}</b><span className="t-cap">{f.label}</span></div>)}
        </div>
      </div>
      {error ? <LoadFailed error={error} onRetry={onRetry} compact />
        : loading ? <div className="rating-blank" role="status">{t('common.loading')}</div>
          : history ? (
            <div role="img" aria-label={t('profile.line', { from: history.points[0], to: history.points[history.points.length - 1], count: history.points.length - 1 })}>
              <RatingLine points={history.points} />
            </div>
          ) : <div className="rating-blank">{t('profile.noRated')}</div>}
    </section>
  );
}
