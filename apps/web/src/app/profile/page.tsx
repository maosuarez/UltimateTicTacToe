'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { ProfileBody } from '@/components/profile/ProfileBody';

export default function ProfilePage() {
  const { t } = useTranslation();
  const { session, configured } = useAuthSession();
  const { profile, stats, loading, error } = useCurrentUser();

  if (!configured) {
    return (
      <main className="page">
        <h1 className="t-h1">{t('profile.title')}</h1>
        <p className="t-body" style={{ maxWidth: 420, textAlign: 'center' }}>
          {t('profile.notConfigured')}
        </p>
        <Link href="/" className="t-body" style={{ color: 'var(--text-2)' }}>&larr; {t('nav.home')}</Link>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="page">
        <h1 className="t-h1">{t('nav.profile')}</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>{t('profile.signInToSee')}</p>
        <Link href="/account" className="btn primary" style={{ textDecoration: 'none' }}>{t('auth.signIn')}</Link>
      </main>
    );
  }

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
        <div className="t-cap" style={{ color: 'var(--red-text)' }}>{error ?? t('profile.couldNotLoad')}</div>
        <Link href="/" className="btn ghost sm" style={{ textDecoration: 'none' }}>&larr; {t('nav.home')}</Link>
      </main>
    );
  }

  return (
    <main className="page" style={{ alignItems: 'center' }}>
      <ProfileBody profile={profile} stats={stats} isSelf friendRequestButton={null} />
    </main>
  );
}
