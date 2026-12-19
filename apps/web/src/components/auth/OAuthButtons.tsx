'use client';

// Google / GitHub buttons (add-oauth-social-login). `signin` starts a new
// session; `link` attaches the provider to the current guest session.

import { useTranslation } from 'react-i18next';
import type { OAuthProvider } from '@/types/user.types';
import { Icon } from '@/components/ui';
import { useOAuth } from '@/hooks/useOAuth';

interface OAuthButtonsProps {
  mode?: 'signin' | 'link';
}

const PROVIDERS: OAuthProvider[] = ['google', 'github'];

export function OAuthButtons({ mode = 'signin' }: OAuthButtonsProps): React.ReactElement {
  const { t } = useTranslation();
  const { pending, error, signIn, link } = useOAuth();

  const label = (p: OAuthProvider): string => {
    if (pending === p) return t('auth.oauth.redirecting');
    if (mode === 'link') return t(p === 'google' ? 'auth.oauth.linkGoogle' : 'auth.oauth.linkGithub');
    return t(p === 'google' ? 'auth.oauth.continueWithGoogle' : 'auth.oauth.continueWithGithub');
  };

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: 8 }}>
        {PROVIDERS.map((p) => (
          <button
            key={p}
            type="button"
            className="btn"
            disabled={pending !== null}
            onClick={() => void (mode === 'link' ? link(p) : signIn(p))}
          >
            <Icon name={p} size={14} /> {label(p)}
          </button>
        ))}
      </div>
      {error && (
        <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginTop: 10 }}>
          {t(`auth.oauth.errors.${error}`)}
        </div>
      )}
    </div>
  );
}
