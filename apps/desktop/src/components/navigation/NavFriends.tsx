import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { Icon, Avatar, EmptyState, LoadFailed } from '../ui';
import type { FriendWithStatus } from '@/types/friends.types';
import { byStatus } from '@/utils/presence';
import type { ErrorKey } from '@/utils/errorMessage';

interface NavFriendsProps {
  friends: FriendWithStatus[];
  loading: boolean;
  error: ErrorKey | null;
  onRetry: () => void;
  navigate: (screen: ScreenName) => void;
}

/** Sidebar friends: loading, failed, empty (compact illustration) and the first three friends are different states. */
export function NavFriends({ friends, loading, error, onRetry, navigate }: NavFriendsProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="nav-section">
      <div className="nav-label">
        <span>{t('nav.friendsSection')}</span>
        <button
          className="btn icon ghost"
          style={{ width: 18, height: 18, padding: 0 }}
          onClick={() => navigate('friends')}
          aria-label={t('a11y.addFriend')}
        >
          <Icon name="plus" size={12} />
        </button>
      </div>
      {error && <LoadFailed error={error} onRetry={onRetry} compact />}
      {loading && friends.length === 0 && (
        <div role="status" style={{ padding: '8px 10px', color: 'var(--text-2)', fontSize: 11.5 }}>{t('common.loading')}</div>
      )}
      {!loading && !error && friends.length === 0 && (
        <div style={{ padding: '12px 8px' }}>
          <EmptyState
            compact
            stacked
            kind="friends"
            headingLevel={0}
            title={t('empty.sidebarFriends.title')}
            body={t('empty.sidebarFriends.body')}
            testId="empty-nav-friends"
            actions={[{ label: t('empty.sidebarFriends.add'), onClick: () => navigate('friends'), primary: true }]}
          />
        </div>
      )}
      {byStatus(friends).slice(0, 3).map((f) => (
        <div key={f.friendship.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px', color: 'var(--text-2)' }}>
          <Avatar name={f.profile.username} userId={f.profile.id} avatarUrl={f.profile.avatarUrl} size={22} status={f.onlineStatus ?? undefined} />
          <div style={{ minWidth: 0, lineHeight: 1.2 }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {f.profile.username}
            </div>
            <div className="t-cap" style={{ fontSize: 10.5 }}>{t(`friends.status.${f.onlineStatus ?? 'unknown'}`)}</div>
          </div>
        </div>
      ))}
      {friends.length > 3 && (
        <button className="nav-item" style={{ padding: '5px 10px', color: 'var(--text-2)', fontSize: 11.5 }} onClick={() => navigate('friends')}>
          <Icon name="users" size={12} />
          <span>{t('nav.viewMore', { count: friends.length - 3 })}</span>
        </button>
      )}
    </div>
  );
}
