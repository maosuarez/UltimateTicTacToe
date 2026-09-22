import { useState } from 'react';
import type { FC } from 'react';
import { describeMatchResult } from '@/utils/tournamentLabels';
import type { LiveMatch } from '@/utils/tournamentLive';
import { ReplayPlayer } from './ReplayPlayer';

export interface ReplayBrowserProps {
  matches: LiveMatch[];
  labels: Record<string, string>;
  blueColor: string;
  redColor: string;
}

/**
 * Completed matches of this session; pick one to step through its recorded
 * moves. There is no command to list stored matches, so only matches played
 * since the app started can be listed (their replays stay in local SQLite).
 */
export const ReplayBrowser: FC<ReplayBrowserProps> = ({ matches, labels, blueColor, redColor }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const ended = matches.filter((m) => m.status === 'ended');
  const selected = ended.find((m) => m.matchId === selectedId) ?? null;
  const nameOf = (id: string): string => labels[id] ?? id;

  return (
    <div className="replay-browser" data-testid="replay-browser">
      <div className="card match-list">
        {ended.map((m) => (
          <button
            key={m.matchId}
            className={`match-row pick${m.matchId === selectedId ? ' watching' : ''}`}
            onClick={() => setSelectedId(m.matchId)}
          >
            <span className="match-names">{nameOf(m.modelXId)} vs {nameOf(m.modelOId)}</span>
            <span className="chip">{describeMatchResult(m.result, nameOf(m.modelXId), nameOf(m.modelOId))}</span>
          </button>
        ))}
        <div className="t-cap" style={{ padding: 10 }}>
          Replays are stored on this device. This list covers matches played in the current session.
        </div>
      </div>
      {selected === null ? (
        <div className="card tournament-empty muted">Select a match to replay it move by move.</div>
      ) : (
        <ReplayPlayer
          key={selected.matchId}
          matchId={selected.matchId}
          modelXName={nameOf(selected.modelXId)}
          modelOName={nameOf(selected.modelOId)}
          blueColor={blueColor}
          redColor={redColor}
        />
      )}
    </div>
  );
};
