'use client';

// Landing page for Supabase's password-reset email link. The recovery token
// in the URL establishes a transient session client-side before this
// renders — same `authChecked` gate used by /confirmed and AuthGuard.

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthSession } from '@/hooks/useAuthSession';

function Card({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <div className="fade-in" style={{
      width: '100%', minHeight: '100vh', display: 'grid', placeItems: 'center',
      padding: 40, boxSizing: 'border-box',
      background: 'radial-gradient(800px 500px at 50% 0%, rgba(59,130,246,.10), transparent 70%)',
    }}>
      <div style={{
        width: 'min(420px, 100%)',
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r-xl)',
        padding: 32,
        boxShadow: 'var(--shadow-lg)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(140deg,var(--blue),var(--violet))',
            display: 'grid', placeItems: 'center',
            boxShadow: '0 4px 20px rgba(59,130,246,.4)',
          }}>
            <span style={{ fontWeight: 800, color: '#fff', fontSize: 20 }}>U</span>
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: '-.01em' }}>Ultimate</div>
            <div className="t-cap">Tic Tac Toe — the meta-game</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function ResetPasswordPage(): React.ReactElement {
  const { authChecked, session, updatePassword } = useAuthSession();
  const router = useRouter();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!authChecked) {
    return (
      <Card>
        <div className="t-cap">Verifying...</div>
      </Card>
    );
  }

  if (!session) {
    return (
      <Card>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 10, textAlign: 'center' }}>
          This password reset link is invalid or expired.
        </div>
        <a href="/" className="btn ghost lg" style={{ width: '100%', display: 'block', textAlign: 'center' }}>
          Back to sign in
        </a>
      </Card>
    );
  }

  if (done) {
    return (
      <Card>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 10, textAlign: 'center' }}>
          Password updated.
        </div>
        <button type="button" className="btn primary lg" style={{ width: '100%' }} onClick={() => router.push('/')}>
          Continue to app
        </button>
      </Card>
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
    <Card>
      <div className="t-tag" style={{ marginBottom: 16 }}>Set a new password</div>
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div style={{ marginBottom: 12 }}>
          <label className="t-cap" style={{ marginBottom: 4, display: 'block' }}>New password</label>
          <input
            className="input"
            type="password"
            placeholder="••••••••"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label className="t-cap" style={{ marginBottom: 4, display: 'block' }}>Confirm password</label>
          <input
            className="input"
            type="password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        {errorMsg && <div style={{ color: 'var(--red)', fontSize: 12, marginBottom: 10 }}>{errorMsg}</div>}
        <button type="submit" className="btn primary lg" style={{ width: '100%' }} disabled={isSubmitting}>
          {isSubmitting ? 'Updating...' : 'Update password'}
        </button>
      </form>
    </Card>
  );
}
