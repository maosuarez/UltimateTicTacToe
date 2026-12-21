import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useFormat } from '@/hooks/useFormat';
import { formatRelative } from '@/utils/format';
import type { ParticipantGame, ParticipantProgress } from '@/utils/onlineTournamentSchedule';

export interface HostConsoleParticipantProps {
  row: ParticipantProgress;
  /** The viewer is the host (and this row is not the host's own entry). */
  canTakeOver: boolean;
  adopted: boolean;
  now: number;
  entryName: (participantId: string) => string;
  accountName: (userId: string) => string;
  onTakeOver: (userId: string) => void;
}

function describeGame(
  t: TFunction, g: ParticipantGame, row: ParticipantProgress,
  entryName: HostConsoleParticipantProps['entryName'], accountName: HostConsoleParticipantProps['accountName'],
): string {
  const base = t('tournament.console.game', { n: g.gameIndex + 1, name: entryName(g.playerOId) });
  if (g.status !== 'done' || g.reportedBy === null) return `${base} - ${t(`tournament.console.status.${g.status}`)}`;
  const result = g.winner === 'draw' ? t('tournament.console.draw') : t('tournament.console.won', { name: g.winner === 'X' ? row.modelName : entryName(g.playerOId) });
  return `${base} - ${result} - ${t('tournament.console.runBy', { name: accountName(g.reportedBy) })}`;
}

/** One participant in the host console: progress, last activity and the manual takeover. */
export const HostConsoleParticipant: FC<HostConsoleParticipantProps> = ({
  row, canTakeOver, adopted, now, entryName, accountName, onTakeOver,
}) => {
  const { t } = useTranslation();
  const format = useFormat();
  const hasPending = row.pending > 0;

  return (
    <li className="console-row" data-testid={`console-${row.participantId}`}>
      <div className="row console-head">
        <span className="model-name">{row.modelName}</span>
        <span className="muted">({row.authorName})</span>
        <span className="chip green">{t('tournament.console.done', { count: row.done })}</span>
        <span className="chip blue">{t('tournament.console.running', { count: row.running })}</span>
        <span className="chip">{t('tournament.console.pending', { count: row.pending })}</span>
      </div>
      {row.lastActivityAt !== null && (
        <div className="t-cap muted">
          {t('tournament.console.lastActivity', { time: format.time(row.lastActivityAt), ago: formatRelative(row.lastActivityAt, format.lang, now) })}
        </div>
      )}

      {canTakeOver && hasPending && adopted && <div className="t-cap">{t('tournament.console.takeOverRunning')}</div>}
      {canTakeOver && hasPending && !adopted && row.absent && (
        <button type="button" className="btn sm" onClick={() => onTakeOver(row.userId)}>
          {t('tournament.console.runPending', { name: row.authorName })}
        </button>
      )}
      {canTakeOver && hasPending && !adopted && !row.absent && row.absentAt !== null && (
        <div className="t-cap muted">
          {t('tournament.console.canRunFrom', { time: format.time(row.absentAt), name: row.authorName })}
        </div>
      )}

      <details className="console-games">
        <summary className="t-cap">{t('tournament.console.games', { count: row.games.length })}</summary>
        <ul>
          {row.games.map((g) => (
            <li key={g.key} className={`t-cap console-game ${g.status}`}>
              {describeGame(t, g, row, entryName, accountName)}
              {g.verification !== null && ` - ${t(`onlineVerification.status.${g.verification}`)}`}
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
};
