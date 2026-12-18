import type { FC } from 'react';
import { useHostConsole } from '@/hooks/useHostConsole';
import { DisputedGames } from './DisputedGames';
import { HostConsoleParticipant } from './HostConsoleParticipant';

/**
 * Per-participant progress of a started online tournament. Everyone sees it
 * read-only; the host also gets "Run pending games of <user>" for absent
 * participants (never automatic).
 */
export const TournamentHostConsole: FC = () => {
  const { rows, isHost, myUserId, adopted, now, entryName, accountName, takeOver, disputes, resolving, resolveDispute } = useHostConsole();
  if (rows.length === 0) return null;

  return (
    <section className="card console" aria-label="Participants progress">
      <div className="t-h3">{isHost ? 'Host console' : 'Participants'}</div>
      <DisputedGames disputes={disputes} resolving={resolving} entryName={entryName} accountName={accountName} onResolve={resolveDispute} />
      <ul className="console-list">
        {rows.map((row) => (
          <HostConsoleParticipant
            key={row.participantId}
            row={row}
            canTakeOver={isHost && row.userId !== myUserId}
            adopted={adopted.includes(row.userId)}
            now={now}
            entryName={entryName}
            accountName={accountName}
            onTakeOver={takeOver}
          />
        ))}
      </ul>
    </section>
  );
};
