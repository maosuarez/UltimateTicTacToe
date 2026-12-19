'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuthSession } from '@/hooks/useAuthSession';
import { supabaseService } from '@/services/supabase.service';
import { Icon } from '@/components/ui';
import type { RemoteMatch } from '@/types/match.types';

function calcPasswordStrength(pw: string): number {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(score, 4);
}

export default function AccountPage() {
  const { session, loading, error, configured, signIn, signUp, signOut } = useAuthSession();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [matches, setMatches] = useState<RemoteMatch[]>([]);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'signUp' || username.length < 3) {
      setUsernameAvailable(null);
      return;
    }
    setCheckingUsername(true);
    const timer = setTimeout(() => {
      void supabaseService.profile
        .checkUsernameAvailable(username)
        .then(setUsernameAvailable)
        .catch(() => setUsernameAvailable(null))
        .finally(() => setCheckingUsername(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [username, mode]);

  useEffect(() => {
    if (!session) {
      setMatches([]);
      return;
    }
    void supabaseService.matches
      .getUserMatches(session.userId, { limit: 20 })
      .then(setMatches)
      .catch((err) => setMatchesError(String((err as { message?: string })?.message ?? err)));
  }, [session]);

  if (!configured) {
    return (
      <main className="page">
        <h1 className="t-h1">Account</h1>
        <p className="t-body" style={{ maxWidth: 420, textAlign: 'center' }}>
          Supabase is not configured in this environment. Set NEXT_PUBLIC_SUPABASE_URL and
          NEXT_PUBLIC_SUPABASE_ANON_KEY (see .env.example) to enable sign-in and match history.
        </p>
        <Link href="/" className="t-body" style={{ color: 'var(--text-2)' }}>&larr; Home</Link>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="page">
        <p className="t-body">Loading…</p>
      </main>
    );
  }

  if (session) {
    return (
      <main className="page">
        <h1 className="t-h1">Account</h1>
        <p className="t-body">Signed in as {session.email}</p>
        <button className="btn secondary" onClick={() => void signOut()}>Sign out</button>

        <div style={{ width: '100%', maxWidth: 480 }}>
          <h2 className="t-h2" style={{ marginBottom: 10 }}>Match history</h2>
          {matchesError && <p className="t-cap" style={{ color: 'var(--danger-text)' }}>{matchesError}</p>}
          {matches.length === 0 && !matchesError && <p className="t-cap">No saved matches yet.</p>}
          <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {matches.map((m) => (
              <li key={m.id} className="t-body" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: 10 }}>
                {m.playerXName} vs {m.playerOName} — {m.result.toUpperCase()} ({m.mode}, {m.totalMoves} moves)
              </li>
            ))}
          </ul>
        </div>

        <Link href="/" className="t-body" style={{ color: 'var(--text-2)' }}>&larr; Home</Link>
      </main>
    );
  }

  const pwStrength = calcPasswordStrength(password);

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setFormError(null);

    // Sign-in accepts an email or a username; the service resolves a username
    // to its account email. Sign-up always needs a real email.
    const identifier = email.trim();
    const validIdentifier = identifier.includes('@')
      ? identifier.includes('.')
      : mode === 'signIn' && identifier.length >= 3;
    if (!validIdentifier) {
      setFormError(mode === 'signIn' ? 'Enter a valid email address or username' : 'Invalid email address');
      return;
    }
    if (mode === 'signUp') {
      if (username.length < 3 || username.length > 20) {
        setFormError('Username must be between 3 and 20 characters');
        return;
      }
      if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(username)) {
        setFormError('Username can only contain letters, numbers, and underscores, and must start with a letter');
        return;
      }
      if (password.length < 8) {
        setFormError('Password must be at least 8 characters');
        return;
      }
    } else if (password.length < 6) {
      setFormError('Password must be at least 6 characters');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'signIn') {
        await signIn(identifier, password);
      } else {
        // Re-check at submit time — the debounced check may be stale or pending.
        if (!(await supabaseService.profile.checkUsernameAvailable(username))) {
          setUsernameAvailable(false);
          setFormError('Username is already taken');
          return;
        }
        await signUp(identifier, password, username);
      }
    } catch {
      // useAuthSession already surfaces the failure via `error`.
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="page">
      <div className="fade-in card" style={{ width: 'min(420px, 100%)', padding: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(140deg,var(--primary),#8B5CF6)',
            display: 'grid', placeItems: 'center',
            boxShadow: '0 4px 20px color-mix(in srgb, var(--primary) 40%, transparent)',
          }}>
            <span style={{ fontWeight: 800, color: '#fff', fontSize: 20 }}>U</span>
          </div>
          <h1 style={{ margin: 0 }}>
            <span style={{ display: 'block', fontWeight: 800, fontSize: 18, letterSpacing: '-.01em' }}>Ultimate</span>
            <span className="t-cap" style={{ display: 'block' }}>Tic Tac Toe</span>
          </h1>
        </div>

        <div className="view-tabs" style={{ borderRadius: 8, padding: 3, marginBottom: 20, background: 'var(--surface-2)', minHeight: 0 }}>
          <button
            type="button"
            aria-pressed={mode === 'signIn'}
            className={`view-tab${mode === 'signIn' ? ' active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => { setMode('signIn'); setFormError(null); }}
          >
            Sign In
          </button>
          <button
            type="button"
            aria-pressed={mode === 'signUp'}
            className={`view-tab${mode === 'signUp' ? ' active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => { setMode('signUp'); setFormError(null); }}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={(e) => void submit(e)}>
          <div style={{ marginBottom: 12 }}>
            <label className="t-cap" htmlFor="account-email" style={{ marginBottom: 4, display: 'block' }}>{mode === 'signIn' ? 'Email or username' : 'Email address'}</label>
            <input
              id="account-email"
              className="input"
              placeholder={mode === 'signIn' ? 'player@example.com or player' : 'player@example.com'}
              type={mode === 'signIn' ? 'text' : 'email'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {mode === 'signUp' && (
            <div style={{ marginBottom: 12 }}>
              <label className="t-cap" htmlFor="account-username" style={{ marginBottom: 4, display: 'block' }}>Username</label>
              <input id="account-username" className="input" placeholder="@player" value={username} onChange={(e) => setUsername(e.target.value)} />
              <div className="row" style={{ marginTop: 4, gap: 6 }}>
                {checkingUsername && <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Checking…</span>}
                {!checkingUsername && usernameAvailable === true && (
                  <><Icon name="check" size={12} style={{ color: 'var(--green-text)' }} /><span style={{ fontSize: 11, color: 'var(--green-text)' }}>Username available</span></>
                )}
                {!checkingUsername && usernameAvailable === false && (
                  <><Icon name="x" size={12} style={{ color: 'var(--danger-text)' }} /><span style={{ fontSize: 11, color: 'var(--danger-text)' }}>Username taken</span></>
                )}
              </div>
            </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <label className="t-cap" htmlFor="account-password" style={{ marginBottom: 4, display: 'block' }}>Password</label>
            <input id="account-password" className="input" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode === 'signUp' && (
              <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1, height: 3, borderRadius: 2,
                      background: i <= pwStrength
                        ? pwStrength <= 1 ? 'var(--danger)' : pwStrength <= 2 ? 'var(--amber)' : 'var(--green)'
                        : 'var(--card-hi, var(--surface-2))',
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {(formError ?? error) && <p className="t-cap" style={{ color: 'var(--danger-text)', marginBottom: 10 }}>{formError ?? error}</p>}

          <button type="submit" className="btn primary lg" style={{ width: '100%', marginBottom: 14 }} disabled={isSubmitting}>
            {isSubmitting ? 'Loading…' : mode === 'signIn' ? 'Sign In' : 'Create Account'}
          </button>

          <div className="row" style={{ marginBottom: 14, gap: 10 }}>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            <span className="t-cap">Or continue with</span>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="btn" disabled title="Coming soon" style={{ opacity: 0.5, cursor: 'not-allowed' }}><Icon name="google" size={14} /> Google</button>
            <button type="button" className="btn" disabled title="Coming soon" style={{ opacity: 0.5, cursor: 'not-allowed' }}><Icon name="github" size={14} /> GitHub</button>
          </div>
        </form>

        <Link href="/" className="t-body" style={{ display: 'block', textAlign: 'center', color: 'var(--text-2)', marginTop: 18 }}>&larr; Home</Link>
      </div>
    </main>
  );
}
