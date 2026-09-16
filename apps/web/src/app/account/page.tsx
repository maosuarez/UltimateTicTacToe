'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuthSession } from '@/hooks/useAuthSession';
import { supabaseService } from '@/services/supabase.service';
import type { RemoteMatch } from '@/types/match.types';

export default function AccountPage() {
  const { session, loading, error, configured, signIn, signUp, signOut } = useAuthSession();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [matches, setMatches] = useState<RemoteMatch[]>([]);
  const [matchesError, setMatchesError] = useState<string | null>(null);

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
          {matchesError && <p className="t-cap" style={{ color: 'var(--red)' }}>{matchesError}</p>}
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

  const submit = async (): Promise<void> => {
    if (mode === 'signIn') {
      await signIn(email, password).catch(() => {});
    } else {
      await signUp(email, password, username).catch(() => {});
    }
  };

  return (
    <main className="page">
      <h1 className="t-h1">{mode === 'signIn' ? 'Sign in' : 'Create account'}</h1>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 320 }}>
        {mode === 'signUp' && (
          <input className="input" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
        )}
        <input className="input" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn" onClick={() => void submit()}>{mode === 'signIn' ? 'Sign in' : 'Sign up'}</button>
        <button className="btn secondary" onClick={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}>
          {mode === 'signIn' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
        </button>
        {error && <p className="t-cap" style={{ color: 'var(--red)' }}>{error}</p>}
        <Link href="/" className="t-body" style={{ textAlign: 'center', color: 'var(--text-2)' }}>&larr; Home</Link>
      </div>
    </main>
  );
}
