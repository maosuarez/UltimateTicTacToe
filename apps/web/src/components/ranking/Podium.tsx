'use client';

import { useTranslation } from 'react-i18next';
import type { RankingEntry } from '@/types/api.types';
import { Avatar, Icon } from '@/components/ui';
import { useFormat } from '@/hooks/useFormat';

/** From left to right: the second, the first and the third. */
const PLACES = [
  { rank: 2, step: 92, avatar: 76 },
  { rank: 1, step: 132, avatar: 96 },
  { rank: 3, step: 66, avatar: 76 },
] as const;

interface PodiumProps {
  /** The first ones, best first; fewer than three leave their place empty. */
  top: RankingEntry[];
  myId: string | null;
  onOpen: (userId: string) => void;
}

export function Podium({ top, myId, onOpen }: PodiumProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <div className="podium">
      {PLACES.map(({ rank, step, avatar }) => {
        const entry = top.find((e) => e.rank === rank);
        if (!entry) return <div key={rank} />;
        const { profile } = entry;
        return (
          <button key={rank} type="button" className={`podium-place metal-${rank}`} onClick={() => onOpen(profile.id)}
            aria-label={t('ranking.place', { rank, name: profile.username, rating: profile.rating })}>
            {rank === 1 && <Icon name="crown" size={30} className="podium-crown" />}
            <span className="podium-frame"><Avatar name={profile.username} userId={profile.id} avatarUrl={profile.avatarUrl} size={avatar} /></span>
            <span className="podium-name"><span title={profile.username}>{profile.username}</span>{profile.id === myId && <span className="chip blue">{t('ranking.you')}</span>}</span>
            <span className="podium-rating t-mono">{format.number(profile.rating)}</span>
            <span className="podium-step" style={{ height: step }}>{rank}</span>
          </button>
        );
      })}
    </div>
  );
}
