'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { usePublicProfile } from '@/hooks/usePublicProfile';
import { ProfileBody } from '@/components/profile/ProfileBody';
import { Icon } from '@/components/ui';

export default function PublicProfilePage() {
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
    requestLoading,
    requestError,
  } = usePublicProfile(userId);

  if (loading) {
    return (
      <main className="page">
        <div className="t-cap" style={{ color: 'var(--text-3)' }}>Loading profile…</div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="page">
        <div className="t-cap" style={{ color: 'var(--red-text)' }}>{error ?? 'Could not load profile'}</div>
        <Link href="/" className="btn ghost sm" style={{ textDecoration: 'none' }}>&larr; Home</Link>
      </main>
    );
  }

  const friendRequestButton = isSelf ? null : (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <button
        className="btn primary"
        onClick={() => void sendFriendRequest()}
        disabled={requestSent || requestLoading}
      >
        <Icon name="plus" size={14} />
        {requestSent ? 'Request Sent' : requestLoading ? 'Sending…' : 'Add Friend'}
      </button>
      {requestError && (
        <span className="t-cap" style={{ color: 'var(--red-text)', fontSize: 11 }}>{requestError}</span>
      )}
    </div>
  );

  return (
    <main className="page" style={{ alignItems: 'center' }}>
      <ProfileBody profile={profile} stats={stats} isSelf={isSelf} friendRequestButton={friendRequestButton} />
    </main>
  );
}
