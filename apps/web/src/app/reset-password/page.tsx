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

export default function ResetPasswordPage(): React.ReactElement {
  const { t } = useTranslation();
  const linkError = useAuthLinkError();
  const { authChecked, session, updatePassword, resetPasswordForEmail } = useAuthSession();
  const router = useRouter();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!authChecked) {
    return (
      <AuthCard>
        <div className="t-cap">Verifying...</div>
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
          Password updated.
        </div>
        <button type="button" className="btn primary lg" style={{ width: '100%' }} onClick={() => router.push('/')}>
          Continue to app
        </button>
      </AuthCard>
    );
  }

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    try {
      await updatePassword(newPassword);
      setDone(true);
    } catch (err) {
      setErrorMsg(err !== null && typeof err === 'object' && 'message' in err ? (err as { message: string }).message : String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCard>
      <div className="t-tag" style={{ marginBottom: 16 }}>Set a new password</div>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div style={{ marginBottom: 12 }}>
          <label className="t-cap" htmlFor="new-password" style={{ marginBottom: 4, display: 'block' }}>New password</label>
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
          <label className="t-cap" htmlFor="confirm-password" style={{ marginBottom: 4, display: 'block' }}>Confirm password</label>
          <input
            id="confirm-password"
            className="input"
            type="password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        {errorMsg && <div style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{errorMsg}</div>}
        <button type="submit" className="btn primary lg" style={{ width: '100%' }} disabled={isSubmitting}>
          {isSubmitting ? 'Updating...' : 'Update password'}
        </button>
      </form>
    </AuthCard>
  );
}
