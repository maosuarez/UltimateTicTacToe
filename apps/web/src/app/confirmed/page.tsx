'use client';

// Landing page for Supabase's sign-up confirmation email link. The Supabase
// SDK processes the token in the URL and establishes a session client-side
// before this renders — same `authChecked` gate AuthGuard's own loading
// screen already waits on (see useAuthSession).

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
        textAlign: 'center',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 22 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(140deg,var(--blue),var(--violet))',
            display: 'grid', placeItems: 'center',
            boxShadow: '0 4px 20px rgba(59,130,246,.4)',
          }}>
            <span style={{ fontWeight: 800, color: '#fff', fontSize: 20 }}>U</span>
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: '-.01em' }}>Ultimate</div>
            <div className="t-cap">Tic Tac Toe — the meta-game</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function ConfirmedPage(): React.ReactElement {
  const { authChecked, session } = useAuthSession();
  const router = useRouter();

  if (!authChecked) {
    return (
      <Card>
        <div className="t-cap">Verifying...</div>
      </Card>
    );
  }

  if (session) {
    return (
      <Card>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 10 }}>Your email has been confirmed.</div>
        <div className="muted" style={{ fontSize: 13, marginBottom: 20 }}>
          You&apos;re signed in and ready to play.
        </div>
        <button type="button" className="btn primary lg" style={{ width: '100%' }} onClick={() => router.push('/')}>
          Continue
        </button>
      </Card>
    );
  }

  return (
    <Card>
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 10 }}>
        This confirmation link is invalid or expired.
      </div>
      <a href="/" className="btn ghost lg" style={{ width: '100%', display: 'block', textAlign: 'center' }}>
        Back to sign in
      </a>
    </Card>
  );
}
