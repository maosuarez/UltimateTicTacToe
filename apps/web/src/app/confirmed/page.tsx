'use client';

// Landing page for Supabase's sign-up confirmation email link. The Supabase
// SDK processes the token in the URL and establishes a session client-side
// before this renders — same `authChecked` gate AuthGuard's own loading
// screen already waits on (see useAuthSession).

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AuthCard } from '@/components/auth/AuthCard';
import { ExpiredLinkForm } from '@/components/auth/ExpiredLinkForm';
import { useAuthLinkError } from '@/hooks/useAuthLinkError';
import { useAuthSession } from '@/hooks/useAuthSession';

export default function ConfirmedPage(): React.ReactElement {
  const { t } = useTranslation();
  const linkError = useAuthLinkError();
  const { authChecked, session, resendConfirmation } = useAuthSession();
  const router = useRouter();

  if (!authChecked) {
    return (
      <AuthCard centered>
        <div className="t-cap">{t('auth.verifying')}</div>
      </AuthCard>
    );
  }

  if (session && !linkError) {
    return (
      <AuthCard centered>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 10 }}>{t('auth.confirmed.title')}</div>
        <div className="muted" style={{ fontSize: 13, marginBottom: 20 }}>
          {t('auth.confirmed.body')}
        </div>
        <button type="button" className="btn primary lg" style={{ width: '100%' }} onClick={() => router.push('/')}>
          {t('auth.continue')}
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard centered>
      <ExpiredLinkForm title={t('auth.links.confirmExpired')} submitLabel={t('auth.links.resendConfirmation')} onRequest={resendConfirmation} />
    </AuthCard>
  );
}
