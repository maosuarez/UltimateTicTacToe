'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { SignInPrompt } from '@/components/layout/SignInPrompt';
import { OwnProfile } from '@/components/profile/OwnProfile';
import { useAuthSession } from '@/hooks/useAuthSession';

export default function ProfilePage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { session, configured } = useAuthSession();

  if (!configured) {
    return (
      <main className="page-center">
        <h1 className="t-h1">{t('profile.title')}</h1>
        <p className="t-body" style={{ maxWidth: 420, textAlign: 'center' }}>{t('profile.notConfigured')}</p>
        <Link href="/" className="t-body" style={{ color: 'var(--text-2)' }}>← {t('nav.home')}</Link>
      </main>
    );
  }
  if (!session) return <SignInPrompt title={t('nav.profile')} body={t('profile.signInToSee')} />;
  return <OwnProfile onBack={() => router.push('/')} backLabel={t('nav.home')} />;
}
