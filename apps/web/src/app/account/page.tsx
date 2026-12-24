'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ViewLogin } from '@/components/auth/ViewLogin';
import { useAuthSession } from '@/hooks/useAuthSession';

/** Where a guest signs in. Whoever has an account manages it in Settings. */
export default function AccountPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { session, isGuest, configured, signIn, signUp, resetPasswordForEmail } = useAuthSession();
  const hasAccount = session !== null && !isGuest;

  useEffect(() => {
    if (hasAccount) router.replace('/settings?section=account');
  }, [hasAccount, router]);

  if (!configured) {
    return (
      <main className="page-center">
        <h1 className="t-h1">{t('pageTitle.account')}</h1>
        <p className="t-body" style={{ maxWidth: 420, textAlign: 'center' }}>{t('account.notConfigured')}</p>
      </main>
    );
  }
  if (hasAccount) return <main className="page-center"><p className="t-body">{t('common.loading')}</p></main>;
  return (
    <ViewLogin
      onSignIn={signIn}
      onSignUp={signUp}
      onGuest={async () => router.push('/')}
      onForgotPassword={resetPasswordForEmail}
    />
  );
}
