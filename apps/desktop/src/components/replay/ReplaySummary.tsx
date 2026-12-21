import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTimeControl } from '@ultimate-tricki/game-core';
import type { TerminationReason, TimeControl } from '@ultimate-tricki/types';
import type { RemoteMatch } from '@/types/match.types';
import { usePlayerName } from '@/hooks/usePlayerName';

interface ReplaySummaryProps {
  match: RemoteMatch;
  terminationReason: TerminationReason | null;
  timeControl: TimeControl | null;
  totalMoves: number;
}

/** Result, how it ended, time control and move count of the open replay. */
export const ReplaySummary: FC<ReplaySummaryProps> = ({ match, terminationReason, timeControl, totalMoves }) => {
  const { t } = useTranslation();
  const playerName = usePlayerName();
  const result =
    match.result === 'x_wins' ? t('replayPage.xWon', { name: playerName(match.playerXName) })
    : match.result === 'o_wins' ? t('replayPage.oWon', { name: playerName(match.playerOName) })
    : match.result === 'draw' ? t('replayPage.draw')
    : t('replayPage.abandoned');
  const details = [
    terminationReason !== null ? t(`replayPage.termination.${terminationReason}`) : null,
    t('replayPage.moves', { count: totalMoves }),
    timeControl !== null ? t('replayPage.timeControl', { value: formatTimeControl(timeControl) }) : null,
  ].filter((d): d is string => d !== null);
  return (
    <div style={{ marginTop: 8 }}>
      <div data-testid="replay-result" style={{ fontWeight: 600, fontSize: 13 }}>{result}</div>
      <div className="t-cap" style={{ marginTop: 2 }}>{details.join(' · ')}</div>
    </div>
  );
};
