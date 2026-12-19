'use client';

import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { formatRatingChange, type RatingResult } from '@ultimate-tricki/game-core';

interface ResultRatingProps {
  /** Null before the match is settled; nothing is shown then or when the wait gave up. */
  result: RatingResult | null;
}

/** What the server stored for the viewer's rating, never an estimate. */
export const ResultRating: FC<ResultRatingProps> = ({ result }) => {
  const { t } = useTranslation();
  if (result === null || result.status === 'unavailable') return null;

  if (result.status !== 'rated') {
    return (
      <div role="status" data-testid="result-rating" data-status={result.status} className="t-cap" style={{ textAlign: 'center' }}>
        {t(result.status === 'waiting' ? 'game.ratingWaiting' : 'game.ratingUnrated')}
      </div>
    );
  }
  const color = result.change > 0 ? 'var(--green-text)' : result.change < 0 ? 'var(--danger-text)' : 'var(--text-2)';
  return (
    <div
      role="status"
      data-testid="result-rating"
      data-status="rated"
      style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}
    >
      <span className="t-cap">{t('game.ratingLabel')}</span>
      <span data-testid="result-rating-change" className="t-mono" style={{ fontSize: 18, fontWeight: 700, color }}>
        {formatRatingChange(result.change)}
      </span>
      {result.newRating !== null && (
        <span data-testid="result-rating-new" className="t-cap">{t('game.ratingNow', { rating: result.newRating })}</span>
      )}
    </div>
  );
};
