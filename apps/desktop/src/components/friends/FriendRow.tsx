import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar } from '../ui';
import { ChallengeDialog } from '@/components/challenge/ChallengeDialog';
import { useMatchBusy } from '@/hooks/useMatchBusy';
import type { FriendWithStatus } from '@/types/friends.types';

interface FriendRowProps {
  friend: FriendWithStatus;
  /** The challenge started: go where its room opens. */
  onChallenge: () => void;
  onViewProfile?: (userId: string) => void;
}

export function FriendRow({ friend, onChallenge, onViewProfile }: FriendRowProps): React.ReactElement {
  const { t } = useTranslation();
  const busy = useMatchBusy();
  const [challenging, setChallenging] = useState(false);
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
      {friend.onlineStatus === 'online' && (
        <button className="btn primary sm" disabled={busy} title={busy ? t('challenge.busy') : undefined} aria-label={t('challenge.challengeName', { name: friend.profile.username })} onClick={() => setChallenging(true)}>
          <Icon name="swords" size={13}/> {t('challenge.challenge')}
        </button>
      )}
      <button
        className="btn icon ghost"
        title={t('friends.viewProfile')}
        aria-label={t('friends.viewProfileOf', { name: friend.profile.username })}
        onClick={() => onViewProfile?.(friend.profile.id)}
      >
        <Icon name="user" size={14}/>
      </button>
      {challenging && <ChallengeDialog friend={friend.profile} onClose={() => setChallenging(false)} onChallenge={onChallenge} />}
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
