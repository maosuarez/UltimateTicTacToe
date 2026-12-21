import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { describeMatchResult } from '@/utils/tournamentLabels';
import type { LiveMatch } from '@/utils/tournamentLive';

export interface MatchListProps {
  matches: LiveMatch[];
  labels: Record<string, string>;
  followedMatchId: string | null;
  onFollow: (matchId: string) => void;
}

/** Live match list, newest first. Running matches can be picked for the fast-forward viewer. */
export const MatchList: FC<MatchListProps> = ({ matches, labels, followedMatchId, onFollow }) => {
  const { t } = useTranslation();
  return (
  <div className="card match-list" data-testid="match-list">
    {matches.length === 0 && <div className="muted" style={{ padding: 12 }}>{t('tournament.matches.waiting')}</div>}
    {[...matches].reverse().map((m) => {
      const x = labels[m.modelXId] ?? m.modelXId;
      const o = labels[m.modelOId] ?? m.modelOId;
      const watching = m.matchId === followedMatchId;
      return (
        <div key={m.matchId} className={`match-row${watching ? ' watching' : ''}`}>
          <span className="match-names">{t('game.versus', { x, o })}</span>
          <span className={m.status === 'running' ? 'chip blue' : 'chip'}>{describeMatchResult(t, m.result, x, o)}</span>
          {m.status === 'running' && (
            <button className="btn sm" disabled={watching} onClick={() => onFollow(m.matchId)}>
              {watching ? t('tournament.matches.watching') : t('tournament.matches.watch')}
            </button>
          )}
        </div>
      );
    })}
  </div>
  );
};
