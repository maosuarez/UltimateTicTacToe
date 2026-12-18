'use client';

// Client-side auth gate wrapping the whole app shell — ported from the gate
// apps/desktop/src/App.tsx runs before rendering the nav panel: block every
// route until session verification completes, then require either an active
// session or an explicit guest choice before exposing Sidebar/children.

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useGameStore } from '@/stores/gameStore';
import { useResumeActiveMatch } from '@/hooks/useActiveMatchGuard';
import { ViewLogin } from '@/components/auth/ViewLogin';
import { Sidebar } from './Sidebar';

/** Routes opened from an auth redirect or email: they must render before, or without, a session. */
const PUBLIC_AUTH_ROUTES = ['/auth/callback', '/reset-password', '/confirmed'];

export function AuthGuard({ children }: { children: ReactNode }): React.ReactElement {
  // First effect of the shell: the pages render once the session is checked, so
  // they find the match already there.
  useEffect(() => useGameStore.getState().restoreLocalGame(), []);
  const { authChecked, session, isGuest, signIn, signUp, enterAsGuest, resetPasswordForEmail } = useAuthSession();
  const { resuming } = useResumeActiveMatch();
  const pathname = usePathname();

  if (PUBLIC_AUTH_ROUTES.includes(pathname)) {
    return <div className="app is-fullscreen">{children}</div>;
  }

  if (!authChecked || resuming) {
    return (
      <div className="app" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: 'linear-gradient(140deg,var(--blue),var(--violet))',
            display: 'grid', placeItems: 'center',
            boxShadow: '0 4px 20px rgba(59,130,246,.4)',
          }}>
            <span style={{ fontWeight: 800, color: '#fff', fontSize: 22 }}>U</span>
          </div>
          <div className="t-cap">Verifying session...</div>
        </div>
      </div>
    );
  }

  const isAuthenticated = !!session || isGuest;

  if (!isAuthenticated) {
    return (
      <div className="app is-fullscreen">
        <ViewLogin
          onSignIn={async (email, password, rememberMe) => {
            await signIn(email, password, rememberMe);
          }}
          onSignUp={(email, password, username) => signUp(email, password, username)}
          onGuest={() => enterAsGuest()}
          onForgotPassword={(email) => resetPasswordForEmail(email)}
        />
      </div>
    );
  }

  return (
    <div className="app">
      <Sidebar />
      <div className="main">{children}</div>
    </div>
  );
}
