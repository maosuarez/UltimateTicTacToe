import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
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

const clock = (ms: number): string => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const ago = (ms: number, now: number): string => {
  const minutes = Math.max(0, Math.floor((now - ms) / 60_000));
  return minutes === 0 ? 'less than a minute ago' : `${minutes} min ago`;
};

function describeGame(g: ParticipantGame, row: ParticipantProgress, entryName: HostConsoleParticipantProps['entryName'], accountName: HostConsoleParticipantProps['accountName']): string {
  const base = `Game ${g.gameIndex + 1} vs ${entryName(g.playerOId)}`;
  if (g.status !== 'done' || g.reportedBy === null) return `${base} - ${g.status}`;
  const result = g.winner === 'draw' ? 'draw' : g.winner === 'X' ? `${row.modelName} won` : `${entryName(g.playerOId)} won`;
  return `${base} - ${result} - run by ${accountName(g.reportedBy)}`;
}

/** One participant in the host console: progress, last activity and the manual takeover. */
export const HostConsoleParticipant: FC<HostConsoleParticipantProps> = ({
  row, canTakeOver, adopted, now, entryName, accountName, onTakeOver,
}) => {
  const { t } = useTranslation();
  const hasPending = row.pending > 0;

  return (
    <li className="console-row" data-testid={`console-${row.participantId}`}>
      <div className="row console-head">
        <span className="model-name">{row.modelName}</span>
        <span className="muted">({row.authorName})</span>
        <span className="chip green">{row.done} done</span>
        <span className="chip blue">{row.running} running</span>
        <span className="chip">{row.pending} pending</span>
      </div>
      {row.lastActivityAt !== null && (
        <div className="t-cap muted">
          Last activity {clock(row.lastActivityAt)} ({ago(row.lastActivityAt, now)})
        </div>
      )}

      {canTakeOver && hasPending && adopted && <div className="t-cap">Running their pending games on your device.</div>}
      {canTakeOver && hasPending && !adopted && row.absent && (
        <button type="button" className="btn sm" onClick={() => onTakeOver(row.userId)}>
          Run pending games of {row.authorName}
        </button>
      )}
      {canTakeOver && hasPending && !adopted && !row.absent && row.absentAt !== null && (
        <div className="t-cap muted">
          You can run their pending games from {clock(row.absentAt)} if {row.authorName} stays inactive.
        </div>
      )}

      <details className="console-games">
        <summary className="t-cap">Games ({row.games.length})</summary>
        <ul>
          {row.games.map((g) => (
            <li key={g.key} className={`t-cap console-game ${g.status}`}>
              {describeGame(g, row, entryName, accountName)}
              {g.verification !== null && ` - ${t(`onlineVerification.status.${g.verification}`)}`}
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
};
