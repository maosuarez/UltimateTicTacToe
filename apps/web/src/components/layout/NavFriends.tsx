'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Avatar, EmptyState, Icon, LoadFailed } from '@/components/ui';
import { byStatus } from '@/utils/presence';
import type { ErrorKey } from '@/utils/errorMessage';
import type { FriendWithStatus } from '@/types/friends.types';

interface NavFriendsProps {
  friends: FriendWithStatus[];
  loading: boolean;
  error?: ErrorKey | null;
  onRetry?: () => void;
  onNavigate?: () => void;
}

export function NavFriends({ friends, loading, error = null, onRetry, onNavigate }: NavFriendsProps): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <div className="nav-section">
      <div className="nav-label">
        <span>{t('nav.friendsSection')}</span>
        <Link href="/friends" className="btn icon ghost" style={{ width: 18, height: 18, padding: 0 }} title={t('nav.addFriend')} onClick={onNavigate}>
          <Icon name="plus" size={12} />
        </Link>
      </div>
      {error && onRetry && <LoadFailed error={error} onRetry={onRetry} compact />}
      {loading ? (
        <div style={{ padding: 'var(--density-item-py) 10px', color: 'var(--text-3)', fontSize: 11.5 }}>{t('common.loading')}</div>
      ) : friends.length === 0 && error ? null : friends.length === 0 ? (
        <div style={{ padding: 'var(--density-pad) 8px' }}>
          <EmptyState compact stacked kind="friends" headingLevel={0} testId="empty-nav-friends" title={t('empty.sidebarFriends.title')} body={t('empty.sidebarFriends.body')}
            actions={[{ label: t('empty.sidebarFriends.add'), onClick: () => { onNavigate?.(); router.push('/friends'); }, primary: true }]} />
        </div>
      ) : (
        <>
          {byStatus(friends).slice(0, 3).map((f) => (
            <div key={f.friendship.id} className="nav-item" style={{ cursor: 'default' }}>
              <Avatar name={f.profile.username} userId={f.profile.id} avatarUrl={f.profile.avatarUrl} size={22} status={f.onlineStatus ?? undefined} />
              <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                <div className="ellipsis" style={{ fontSize: 12.5, fontWeight: 600 }}>{f.profile.username}</div>
                <div className="t-cap" style={{ fontSize: 10.5 }}>{t(`friends.status.${f.onlineStatus ?? 'unknown'}`)}</div>
              </div>
            </div>
          ))}
          {friends.length > 3 && (
            <Link href="/friends" className="nav-item" style={{ color: 'var(--text-3)', fontSize: 11.5 }} onClick={onNavigate}>
              <Icon name="users" size={12} />
              <span>{t('nav.viewMore', { count: friends.length - 3 })}</span>
            </Link>
          )}
        </>
      )}
    </div>
  );
}
