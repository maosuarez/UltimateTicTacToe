'use client';

import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { RemoteMatch } from '@/types/match.types';
import { useBotName } from '@/hooks/useBotName';

interface ReplaySummaryProps {
  match: RemoteMatch;
  totalMoves: number;
}

/** Result and move count of the open replay. */
export const ReplaySummary: FC<ReplaySummaryProps> = ({ match, totalMoves }) => {
  const { t } = useTranslation();
  const playerName = useBotName();
  const result =
    match.result === 'x_wins' ? t('replayPage.xWon', { name: playerName(match.playerXName) })
    : match.result === 'o_wins' ? t('replayPage.oWon', { name: playerName(match.playerOName) })
    : match.result === 'draw' ? t('replayPage.draw')
    : t('replayPage.abandoned');
  return (
    <div style={{ marginTop: 8 }}>
      <div data-testid="replay-result" style={{ fontWeight: 600, fontSize: 13 }}>{result}</div>
      <div className="t-cap" style={{ marginTop: 2 }}>{t('replayPage.moves', { count: totalMoves })}</div>
    </div>
  );
};
