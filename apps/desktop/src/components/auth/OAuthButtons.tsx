// Google / GitHub buttons (add-oauth-social-login). The flow finishes in the
// system browser, so while it runs we show a hint and a Cancel action (the
// app can't detect the browser tab being closed).

import React from 'react';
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
  const { pending, error, signIn, link, cancel } = useOAuth();

  const label = (p: OAuthProvider): string => {
    if (mode === 'link') return t(p === 'google' ? 'auth.oauth.linkGoogle' : 'auth.oauth.linkGithub');
    return t(p === 'google' ? 'auth.oauth.continueWithGoogle' : 'auth.oauth.continueWithGithub');
  };

  return (
    <div>
      {/* Side by side only when each label fits; otherwise stacked, never wider than the card. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 8 }}>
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
      {pending && (
        <div className="row" style={{ marginTop: 10, gap: 8, fontSize: 12 }}>
          <span className="muted">{t('auth.oauth.waitingBrowser')}</span>
          <div className="spacer" />
          <button type="button" className="btn ghost sm" onClick={cancel}>{t('common.cancel')}</button>
        </div>
      )}
      {error && (
        <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginTop: 10 }}>
          {t(`auth.oauth.errors.${error}`)}
        </div>
      )}
    </div>
  );
}
