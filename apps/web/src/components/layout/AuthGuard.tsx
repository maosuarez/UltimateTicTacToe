'use client';

// Client-side auth gate wrapping the whole app shell — ported from the gate
// apps/desktop/src/App.tsx runs before rendering the nav panel: block every
// route until session verification completes, then require either an active
// session or an explicit guest choice before exposing Sidebar/children.

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useGameStore } from '@/stores/gameStore';
import { useResumeActiveMatch } from '@/hooks/useActiveMatchGuard';
import { useLiveMatchWatch } from '@/hooks/useLiveMatchWatch';
import { useAchievementNews } from '@/hooks/useAchievementNews';
import { LiveMatchNotice } from '@/components/match/LiveMatchNotice';
import { AchievementToast } from '@/components/achievements/AchievementToast';
import { ChallengeHost } from '@/components/challenge/ChallengeHost';
import { ViewLogin } from '@/components/auth/ViewLogin';
import { PUBLIC_AUTH_ROUTES, pageTitleKey } from '@/utils/routes';
import { Sidebar } from './Sidebar';

export function AuthGuard({ children }: { children: ReactNode }): React.ReactElement {
  const { t } = useTranslation();
  // First effect of the shell: the pages render once the session is checked, so
  // they find the match already there.
  useEffect(() => useGameStore.getState().restoreLocalGame(), []);
  const { authChecked, session, isGuest, signIn, signUp, enterAsGuest, resetPasswordForEmail } = useAuthSession();
  const { resuming } = useResumeActiveMatch();
  useLiveMatchWatch();
  useAchievementNews();
  const router = useRouter();
  const pathname = usePathname();

  // An address the app does not have shows the 404 page, signed in or not.
  if (PUBLIC_AUTH_ROUTES.includes(pathname) || pageTitleKey(pathname) === null) {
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
          <div className="t-cap">{t('auth.verifyingSession')}</div>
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
      <div className="main">
        <LiveMatchNotice onContinued={() => router.push('/play')} />
        {children}
      </div>
      <AchievementToast onOpen={() => router.push('/achievements')} />
      <ChallengeHost />
    </div>
  );
}
