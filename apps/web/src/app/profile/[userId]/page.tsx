'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { usePublicProfile } from '@/hooks/usePublicProfile';
import { ProfileBody } from '@/components/profile/ProfileBody';
import { Icon } from '@/components/ui';

export default function PublicProfilePage() {
  const { t } = useTranslation();
  const params = useParams<{ userId: string }>();
  const userId = params.userId;

  const {
    profile,
    stats,
    loading,
    error,
    isSelf,
    sendFriendRequest,
    requestSent,
    isFriend,
    requestLoading,
    requestError,
  } = usePublicProfile(userId);

  if (loading) {
    return (
      <main className="page">
        <div className="t-cap" style={{ color: 'var(--text-3)' }}>{t('profile.loadingProfile')}</div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="page">
        <div className="t-cap" style={{ color: 'var(--danger-text)' }}>{t(error ?? 'profile.couldNotLoad')}</div>
        <Link href="/" className="btn ghost sm">← {t('nav.home')}</Link>
      </main>
    );
  }

  const friendRequestButton = isSelf ? null : isFriend ? (
    <span className="chip green"><Icon name="check" size={11} /> {t('friends.isFriend')}</span>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <button
        className="btn primary"
        onClick={() => void sendFriendRequest()}
        disabled={requestSent || requestLoading}
      >
        <Icon name="plus" size={14} />
        {requestSent ? t('friends.requestSent') : requestLoading ? t('auth.links.sending') : t('friends.add')}
      </button>
      {requestError && (
        <span className="t-cap" style={{ color: 'var(--danger-text)', fontSize: 11 }}>{t(requestError)}</span>
      )}
    </div>
  );

  return (
    <main className="page" style={{ alignItems: 'center' }}>
      <ProfileBody profile={profile} stats={stats} isSelf={isSelf} friendRequestButton={friendRequestButton} />
    </main>
  );
}
