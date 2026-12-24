import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar } from '../ui';
import { ChallengeButton } from '@/components/challenge/ChallengeButton';
import type { FriendWithStatus } from '@/types/friends.types';

interface FriendRowProps {
  friend: FriendWithStatus;
  /** The challenge started: go where its room opens. */
  onChallenge: () => void;
  onViewProfile?: (userId: string) => void;
}

export function FriendRow({ friend, onChallenge, onViewProfile }: FriendRowProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="row" style={{
      padding: '10px 12px', borderRadius: 8,
      background: 'var(--surface-2)', border: '1px solid var(--border)', gap: 10,
    }}>
      <Avatar name={friend.profile.username} userId={friend.profile.id} avatarUrl={friend.profile.avatarUrl} size={34} status={friend.onlineStatus ?? undefined} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 13 }}>
          {friend.profile.username}
        </div>
        <div className="t-cap" style={{ color: 'var(--text-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {t(`friends.status.${friend.onlineStatus ?? 'unknown'}`)}
        </div>
      </div>
      <ChallengeButton friend={friend.profile} status={friend.onlineStatus} onChallenge={onChallenge} />
      <button
        className="btn icon ghost"
        title={t('friends.viewProfile')}
        aria-label={t('friends.viewProfileOf', { name: friend.profile.username })}
        onClick={() => onViewProfile?.(friend.profile.id)}
      >
        <Icon name="user" size={14}/>
      </button>
    </div>
  );
}

interface SectionProps {
  title: string;
  count: number;
  children: React.ReactNode;
}

export function FriendSection({ title, count, children }: SectionProps): React.ReactElement {
  return (
    <div style={{ marginBottom: 18 }}>
      <div className="row" style={{ marginBottom: 8 }}>
        <div className="t-h3">{title}</div>
        <span className="chip" style={{ marginLeft: 8, fontSize: 11 }}>{count}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {children}
      </div>
    </div>
  );
}
