import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import { ChallengeButton } from '@/components/challenge/ChallengeButton';
import { Avatar, Icon } from '@/components/ui';
import type { FriendWithStatus } from '@/types/friends.types';

/** A friend to challenge; their profile is where the friendship ends, as on the desktop. */
export function FriendRow({ friend }: { friend: FriendWithStatus }): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const name = friend.profile.username;
  return (
    <div className="row" style={{
      padding: '10px 12px', borderRadius: 8,
      background: 'var(--surface-2)', border: '1px solid var(--border)', gap: 10,
    }}>
      <Avatar name={name} userId={friend.profile.id} avatarUrl={friend.profile.avatarUrl} size={34} status={friend.onlineStatus ?? undefined} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ellipsis" style={{ fontWeight: 600, fontSize: 13 }}>{name}</div>
        <div className="t-cap ellipsis" style={{ color: 'var(--text-3)' }}>{t(`friends.status.${friend.onlineStatus ?? 'unknown'}`)}</div>
      </div>
      <ChallengeButton friend={friend.profile} status={friend.onlineStatus} onChallenge={() => router.push('/lobby')} />
      <Link href={`/profile/${friend.profile.id}`} className="btn icon ghost" title={t('friends.viewProfile')} aria-label={t('friends.viewProfileOf', { name })}>
        <Icon name="user" size={14} />
      </Link>
    </div>
  );
}
