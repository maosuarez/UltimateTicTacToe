'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePublicProfile } from '@/hooks/usePublicProfile';
import { FriendActions } from './FriendActions';
import { ProfileBody } from './ProfileBody';
import { ProfileLoadState } from './ProfileLoadState';

interface PublicProfileProps { userId: string; onBack: () => void; backLabel: string }

/** Somebody else's profile: ask for their friendship, or challenge them once they are a friend. */
export function PublicProfile({ userId, onBack, backLabel }: PublicProfileProps): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { session, isGuest } = useAuthSession();
  const p = usePublicProfile(userId);
  if (p.loading || !p.profile) {
    return <ProfileLoadState loading={p.loading} error={p.error ?? 'errors.generic'} onRetry={p.reload} onBack={onBack} backLabel={backLabel} />;
  }
  // Friendship is between accounts.
  const canAsk = session !== null && !isGuest;
  const actions = p.isFriend ? <FriendActions profile={p.profile} onChallenge={() => router.push('/lobby')} /> : canAsk && (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <button type="button" className="btn primary" onClick={() => void p.sendFriendRequest()} disabled={p.requestSent || p.requestLoading}>
        <Icon name="plus" size={14} /> {p.requestSent ? t('friends.requestSent') : p.requestLoading ? t('common.sending') : t('friends.add')}
      </button>
      {p.requestError && <span className="t-cap" style={{ color: 'var(--danger-text)' }}>{t(p.requestError)}</span>}
    </div>
  );
  return (
    <ProfileBody profile={p.profile} stats={p.stats} statsError={p.statsError} onRetryStats={p.retryStats} onBack={onBack} backLabel={backLabel} actions={actions} />
  );
}
