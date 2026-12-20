'use client';

// Landing page for Supabase's password-reset email link. The recovery token
// in the URL establishes a transient session client-side before this
// renders — same `authChecked` gate used by /confirmed and AuthGuard.

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AuthCard } from '@/components/auth/AuthCard';
import { ExpiredLinkForm } from '@/components/auth/ExpiredLinkForm';
import { useAuthLinkError } from '@/hooks/useAuthLinkError';
import { useAuthSession } from '@/hooks/useAuthSession';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

export default function ResetPasswordPage(): React.ReactElement {
  const { t } = useTranslation();
  const linkError = useAuthLinkError();
  const { authChecked, session, updatePassword, resetPasswordForEmail } = useAuthSession();
  const router = useRouter();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<ErrorKey | null>(null);
  const [done, setDone] = useState(false);

  if (!authChecked) {
    return (
      <AuthCard>
        <div className="t-cap">{t('auth.verifying')}</div>
      </AuthCard>
    );
  }

  if (!session || linkError) {
    return (
      <AuthCard>
        <ExpiredLinkForm title={t('auth.links.resetExpired')} submitLabel={t('auth.links.sendResetLink')} onRequest={resetPasswordForEmail} />
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 10, textAlign: 'center' }}>
          {t('auth.reset.done')}
        </div>
        <button type="button" className="btn primary lg" style={{ width: '100%' }} onClick={() => router.push('/')}>
          {t('auth.reset.continue')}
        </button>
      </AuthCard>
    );
  }

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg('errors.auth.passwordShort8');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('errors.auth.passwordMismatch');
      return;
    }

    setIsSubmitting(true);
    try {
      await updatePassword(newPassword);
      setDone(true);
    } catch (err) {
      setErrorMsg(errorKeyOf(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCard>
      <div className="t-tag" style={{ marginBottom: 16 }}>{t('auth.reset.title')}</div>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div style={{ marginBottom: 12 }}>
          <label className="t-cap" htmlFor="new-password" style={{ marginBottom: 4, display: 'block' }}>{t('auth.reset.newPassword')}</label>
          <input
            id="new-password"
            className="input"
            type="password"
            placeholder="••••••••"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label className="t-cap" htmlFor="confirm-password" style={{ marginBottom: 4, display: 'block' }}>{t('auth.reset.confirmPassword')}</label>
          <input
            id="confirm-password"
            className="input"
            type="password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        {errorMsg && <div style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{t(errorMsg)}</div>}
        <button type="submit" className="btn primary lg" style={{ width: '100%' }} disabled={isSubmitting}>
          {isSubmitting ? t('auth.reset.updating') : t('auth.reset.update')}
        </button>
      </form>
    </AuthCard>
  );
}
