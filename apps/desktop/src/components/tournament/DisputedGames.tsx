import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { OnlineTournamentMatch } from '@ultimate-tricki/types';

export interface DisputedGamesProps {
  disputes: { match: OnlineTournamentMatch; canResolve: boolean }[];
  /** Match ids being replayed on this device. */
  resolving: readonly string[];
  entryName: (participantId: string) => string;
  accountName: (userId: string) => string;
  onResolve: (matchId: string) => void;
}

/** Games whose replay gave another result: out of the standings until the host replays them. */
export const DisputedGames: FC<DisputedGamesProps> = ({ disputes, resolving, entryName, accountName, onResolve }) => {
  const { t } = useTranslation();
  if (disputes.length === 0) return null;
  return (
    <div className="tournament-alert warn" data-testid="disputed-games" style={{ display: 'block' }}>
      <div>{t('onlineVerification.disputedTitle', { count: disputes.length })}</div>
      <ul className="console-list">
        {disputes.map(({ match, canResolve }) => (
          <li key={match.matchId} className="row t-cap" style={{ flexWrap: 'wrap' }}>
            <span>
              {t('onlineVerification.disputedGame', {
                x: entryName(match.playerXId), o: entryName(match.playerOId), game: match.gameIndex + 1, reporter: accountName(match.reportedBy),
              })}
            </span>
            {canResolve && (
              <button type="button" className="btn sm" disabled={resolving.includes(match.matchId)} onClick={() => onResolve(match.matchId)}>
                {resolving.includes(match.matchId) ? t('onlineVerification.rerunning') : t('onlineVerification.rerun')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
