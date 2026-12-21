import { useState } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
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
            <span className="match-names">{t('game.versus', { x: nameOf(m.modelXId), o: nameOf(m.modelOId) })}</span>
            <span className="chip">{describeMatchResult(t, m.result, nameOf(m.modelXId), nameOf(m.modelOId))}</span>
          </button>
        ))}
        <div className="t-cap" style={{ padding: 10 }}>
          {t('tournament.browser.stored')}
        </div>
      </div>
      {selected === null ? (
        <div className="card tournament-empty muted">{t('tournament.browser.select')}</div>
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
