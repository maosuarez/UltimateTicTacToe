'use client';

// OAuth return route (add-oauth-social-login). Supabase redirects here with a
// PKCE `?code=` (sign-in), implicit tokens in the hash (guest linkIdentity) or
// an `error`. AuthGuard renders this route bare so it can run unauthenticated.

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useOAuth } from '@/hooks/useOAuth';

export default function AuthCallbackPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { error, complete } = useOAuth();
  const started = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // A code is single-use: never exchange twice (StrictMode re-runs effects).
    if (started.current) return;
    started.current = true;
    const url = window.location.href;
    window.history.replaceState(null, '', '/auth/callback');
    void complete(url).then((ok) => {
      if (ok) router.replace('/');
      else setFailed(true);
    });
  }, [complete, router]);

  return (
    <div className="fade-in" style={{ width: '100%', minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 40 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, maxWidth: 360, textAlign: 'center' }}>
        <h1 className="sr-only">{t('auth.signIn')}</h1>
        {failed ? (
          <>
            <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 13 }}>
              {t(`auth.oauth.errors.${error ?? 'failed'}`)}
            </div>
            <button type="button" className="btn primary" onClick={() => router.replace('/')}>
              {t('auth.oauth.backToLogin')}
            </button>
          </>
        ) : (
          <div className="t-cap">{t('auth.oauth.completing')}</div>
        )}
      </div>
    </div>
  );
}
