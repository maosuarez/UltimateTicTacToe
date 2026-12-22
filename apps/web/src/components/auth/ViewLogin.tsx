'use client';

// Ported from apps/desktop/src/pages/LoginPage.tsx (ViewLogin) — same three-tab
// (Sign In / Create Account / Guest) auth gate, password strength meter, live
// username availability check and Remember Me toggle, so web matches desktop's
// auth UX exactly.

import { useState, useEffect, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icon, Switch, TabList, TabPanel } from '@/components/ui';
import { OAuthButtons } from './OAuthButtons';
import { supabaseService } from '@/services/supabase.service';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface ViewLoginProps {
  onSignIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  onSignUp: (email: string, password: string, username: string) => Promise<boolean>;
  onGuest: () => Promise<void>;
  onForgotPassword: (email: string) => Promise<void>;
}

type LoginTab = 'login' | 'register' | 'guest';

const TAB_KEYS = { login: 'auth.signIn', register: 'auth.createAccount', guest: 'auth.guest' } as const;

function calcPasswordStrength(pw: string): number {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(score, 4);
}

export function ViewLogin({ onSignIn, onSignUp, onGuest, onForgotPassword }: ViewLoginProps): React.ReactElement {
  const { t } = useTranslation();
  const [tab, setTab] = useState<LoginTab>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<ErrorKey | null>(null);
  const [infoMsg, setInfoMsg] = useState(false);
  const tabs = (Object.keys(TAB_KEYS) as LoginTab[]).map((key) => ({ key, label: t(TAB_KEYS[key]) }));
  const [rememberMe, setRememberMe] = useState(true);

  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);

  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  const handleTabChange = (k: LoginTab): void => {
    setTab(k);
    setErrorMsg(null);
    setInfoMsg(false);
    setForgotPasswordMode(false);
    setForgotSent(false);
  };

  useEffect(() => {
    if (tab !== 'register' || username.length < 3) {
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
    }, 500);
    return () => clearTimeout(timer);
  }, [username, tab]);

  const handleSignIn = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    // The login tab accepts an email or a username; the service resolves a
    // username to its account email.
    const identifier = email.trim();
    if (identifier.includes('@') ? !identifier.includes('.') : identifier.length < 3) {
      setErrorMsg('errors.auth.identifierInvalid'); setIsSubmitting(false); return;
    }
    if (password.length < 6) {
      setErrorMsg('errors.auth.passwordShort6'); setIsSubmitting(false); return;
    }

    try {
      await onSignIn(identifier, password, rememberMe);
    } catch (err) {
      setErrorMsg(errorKeyOf(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(false);
    setIsSubmitting(true);

    if (!email.includes('@') || !email.includes('.')) {
      setErrorMsg('errors.auth.emailInvalid'); setIsSubmitting(false); return;
    }
    if (username.length < 3 || username.length > 20) {
      setErrorMsg('errors.username.length'); setIsSubmitting(false); return;
    }
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(username)) {
      setErrorMsg('errors.username.chars'); setIsSubmitting(false); return;
    }
    if (password.length < 8) {
      setErrorMsg('errors.auth.passwordShort8'); setIsSubmitting(false); return;
    }

    try {
      // Re-check at submit time — the debounced check may be stale or pending.
      if (!(await supabaseService.profile.checkUsernameAvailable(username))) {
        setUsernameAvailable(false);
        setErrorMsg('errors.auth.usernameTaken'); return;
      }
      const signedIn = await onSignUp(email, password, username);
      if (!signedIn) {
        setInfoMsg(true);
      }
    } catch (err) {
      setErrorMsg(errorKeyOf(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuest = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onGuest();
    } catch (err) {
      setErrorMsg(errorKeyOf(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async (): Promise<void> => {
    setErrorMsg(null);
    if (!email.includes('@') || !email.includes('.')) {
      setErrorMsg('errors.auth.emailInvalid');
      return;
    }
    setIsSubmitting(true);
    try {
      await onForgotPassword(email);
      setForgotSent(true);
    } catch (err) {
      setErrorMsg(errorKeyOf(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackToSignIn = (): void => {
    setForgotPasswordMode(false);
    setForgotSent(false);
    setErrorMsg(null);
  };

  const pwStrength = calcPasswordStrength(password);

  return (
    <div className="fade-in auth-screen" style={{
      width: '100%', minHeight: '100vh', display: 'grid', placeItems: 'center',
      boxSizing: 'border-box',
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
          <h1 style={{ margin: 0 }}>
            <span style={{ display: 'block', fontWeight: 800, fontSize: 18, letterSpacing: '-.01em' }}>Ultimate</span>
            <span className="t-cap" style={{ display: 'block' }}>Tic Tac Toe</span>
          </h1>
        </div>

        <TabList
          id="login"
          label={t('auth.access')}
          style={{ display: 'flex', background: 'var(--surface-2)', borderRadius: 8, padding: 3, marginBottom: 20 }}
          tabs={tabs}
          value={tab}
          onChange={handleTabChange}
          tabClassName={(selected) => `seg-tab${selected ? ' active' : ''}`}
        />

        <TabPanel id="login" value={tab}>
        {tab === 'guest' ? (
          <form onSubmit={(e) => void handleGuest(e)}>
            <div className="t-tag" style={{ marginBottom: 8 }}>{t('auth.guestMode')}</div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
              {t('auth.guestIntro')}
            </div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
              {t('auth.guestName')}
            </div>
            {errorMsg && <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{t(errorMsg)}</div>}
            <button type="submit" className="btn primary lg" style={{ width: '100%' }} disabled={isSubmitting}>
              {isSubmitting ? t('common.loading') : <>{t('auth.continueGuest')} <Icon name="arrow-r" size={14} /></>}
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void (tab === 'login' ? handleSignIn(e) : handleSignUp(e))}>
            <div style={{ marginBottom: 12 }}>
              <label className="t-cap" htmlFor="login-email" style={{ marginBottom: 4, display: 'block' }}>
                {tab === 'login' && !forgotPasswordMode ? t('auth.emailOrUsername') : t('auth.emailAddress')}
              </label>
              <input
                id="login-email"
                className="input"
                placeholder={tab === 'login' && !forgotPasswordMode ? t('auth.emailOrUsernamePlaceholder') : t('auth.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {tab === 'register' && (
              <div style={{ marginBottom: 12 }}>
                <label className="t-cap" htmlFor="login-username" style={{ marginBottom: 4, display: 'block' }}>{t('auth.username')}</label>
                <input id="login-username" className="input" placeholder={t('auth.usernamePlaceholder')} value={username} onChange={(e) => setUsername(e.target.value)} />
                <div className="row" style={{ marginTop: 4, gap: 6 }}>
                  {checkingUsername && <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{t('auth.checking')}</span>}
                  {!checkingUsername && usernameAvailable === true && (
                    <><Icon name="check" size={12} style={{ color: 'var(--green-text)' }} /><span style={{ fontSize: 11, color: 'var(--green-text)' }}>{t('auth.usernameAvailable')}</span></>
                  )}
                  {!checkingUsername && usernameAvailable === false && (
                    <><Icon name="x" size={12} style={{ color: 'var(--danger-text)' }} /><span style={{ fontSize: 11, color: 'var(--danger-text)' }}>{t('auth.usernameTaken')}</span></>
                  )}
                </div>
              </div>
            )}
            {tab === 'login' && forgotPasswordMode ? (
              <>
                {forgotSent ? (
                  <div style={{ color: 'var(--green-text)', fontSize: 13, marginBottom: 16 }}>
                    {t('auth.resetSent')}
                  </div>
                ) : (
                  <>
                    <div className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
                      {t('auth.resetHint')}
                    </div>
                    {errorMsg && <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{t(errorMsg)}</div>}
                    <button
                      type="button"
                      className="btn primary lg"
                      style={{ width: '100%', marginBottom: 10 }}
                      disabled={isSubmitting}
                      onClick={() => void handleForgotPassword()}
                    >
                      {isSubmitting ? t('auth.links.sending') : t('auth.sendResetLink')}
                    </button>
                  </>
                )}
                <button type="button" className="btn ghost" style={{ width: '100%' }} onClick={handleBackToSignIn}>
                  {t('auth.oauth.backToLogin')}
                </button>
              </>
            ) : (
              <>
                <div style={{ marginBottom: 16 }}>
                  <label className="t-cap" htmlFor="login-password" style={{ marginBottom: 4, display: 'block' }}>{t('auth.password')}</label>
                  <input id="login-password" className="input" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
                  {tab === 'register' && (
                    <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} style={{
                          flex: 1, height: 3, borderRadius: 2,
                          background: i <= pwStrength
                            ? pwStrength <= 1 ? 'var(--danger)' : pwStrength <= 2 ? 'var(--amber)' : 'var(--green)'
                            : 'var(--card-hi)',
                        }} />
                      ))}
                    </div>
                  )}
                </div>
                {tab === 'login' && (
                  <div className="row" style={{ marginBottom: 18 }}>
                    <div className="row" style={{ gap: 6, fontSize: 12, color: 'var(--text-2)' }}>
                      <Switch label={t('auth.rememberMe')} on={rememberMe} onChange={setRememberMe} />
                      <span aria-hidden="true">{t('auth.rememberMe')}</span>
                    </div>
                    <div className="spacer" />
                    <button type="button" className="link-btn" style={{ fontSize: 12 }} onClick={() => setForgotPasswordMode(true)}>
                      {t('auth.forgot')}
                    </button>
                  </div>
                )}
                {infoMsg && <div role="status" style={{ color: 'var(--green-text)', fontSize: 12, marginBottom: 10 }}>{t('auth.accountCreated')}</div>}
                {errorMsg && <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{t(errorMsg)}</div>}
                <button type="submit" className="btn primary lg" style={{ width: '100%', marginBottom: 14 }} disabled={isSubmitting}>
                  {isSubmitting ? t('common.loading') : <>{tab === 'login' ? t('auth.signIn') : t('auth.createAccount')} <Icon name="arrow-r" size={14} /></>}
                </button>
                <div className="row" style={{ marginBottom: 14, gap: 10 }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                  <span className="t-cap">{t('auth.oauth.orContinueWith')}</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                </div>
                <OAuthButtons />
              </>
            )}
          </form>
        )}
        </TabPanel>
        <div className="t-cap" style={{ textAlign: 'center', marginTop: 14 }}>
          <Link href="/privacy" className="link-btn">{t('pageTitle.privacy')}</Link>
        </div>
      </div>
    </div>
  );
}
