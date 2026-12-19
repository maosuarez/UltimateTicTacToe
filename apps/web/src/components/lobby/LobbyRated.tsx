'use client';

import { useTranslation } from 'react-i18next';
import { RatedMismatch } from '@/components/game/RatedMismatch';
import { useMatchRating } from '@/hooks/useMatchRating';

/** Tells both players, before the match starts, whether it changes ratings. */
export function LobbyRated(): React.ReactElement {
  const { t } = useTranslation();
  const { rating, noAccount } = useMatchRating();
  const text = noAccount ? t('game.ratedNoAccount') : t(rating === 'rated' ? 'game.ratedHint' : 'game.casualHint');
  return (
    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div data-testid="lobby-rated" className="t-cap">{text}</div>
      <RatedMismatch />
    </div>
  );
}
