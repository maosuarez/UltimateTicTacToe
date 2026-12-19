import React from 'react';
import { useTranslation } from 'react-i18next';
import { DialogFrame, Icon, Switch, TabList, TabPanel } from '../components/ui';
import { OAuthButtons } from '../components/auth/OAuthButtons';
import { supabaseService } from '../services/supabase.service';
import type { ScreenName } from '@ultimate-tricki/types';

interface ViewLoginProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  onSignIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  onSignUp: (email: string, password: string, username: string) => Promise<boolean>;
  onGuest: () => Promise<void>;
  onForgotPassword: (email: string) => Promise<void>;
  /** Set when a guest opened this page: returns to the guest session untouched. */
  onCancel?: () => void;
}

type LoginTab = 'login' | 'register' | 'guest';

const TAB_LABEL_KEYS: Record<LoginTab, string> = {
  login: 'auth.signIn',
  register: 'auth.createAccount',
  guest: 'auth.guest',
};

function calcPasswordStrength(pw: string): number {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(score, 4);
}

export function ViewLogin({ navigate: _navigate, blueColor: _blueColor, onSignIn, onSignUp, onGuest, onForgotPassword, onCancel }: ViewLoginProps): React.ReactElement {
  const { t } = useTranslation();
  const [tab, setTab] = React.useState<LoginTab>('login');

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [username, setUsername] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [infoMsg, setInfoMsg] = React.useState<string | null>(null);
  const [rememberMe, setRememberMe] = React.useState(true);

  const [usernameAvailable, setUsernameAvailable] = React.useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = React.useState(false);

  const [forgotPasswordMode, setForgotPasswordMode] = React.useState(false);
  const [forgotSent, setForgotSent] = React.useState(false);

  // Another anonymous user would orphan the guest session, so there is no Guest tab here.
  const tabs: LoginTab[] = onCancel ? ['login', 'register'] : ['login', 'register', 'guest'];

  const handleTabChange = (k: LoginTab) => {
    setTab(k);
    setErrorMsg(null);
    setInfoMsg(null);
    setForgotPasswordMode(false);
    setForgotSent(false);
  };

  React.useEffect(() => {
    if (tab !== 'register' || username.length < 3) {
      setUsernameAvailable(null);
      return;
    }
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      try {
        const available = await supabaseService.profile.checkUsernameAvailable(username);
        setUsernameAvailable(available);
      } catch {
        setUsernameAvailable(null);
      } finally {
        setCheckingUsername(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [username, tab]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    // The login tab accepts an email or a username; the service resolves a
    // username to its account email.
    const identifier = email.trim();
    if (identifier.includes('@') ? !identifier.includes('.') : identifier.length < 3) {
      setErrorMsg('Enter a valid email address or username'); setIsSubmitting(false); return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters'); setIsSubmitting(false); return;
    }

    try {
      await onSignIn(identifier, password, rememberMe);
    } catch (err) {
      const msg = err !== null && typeof err === 'object' && 'message' in err
        ? (err as { message: string }).message
        : String(err);
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSubmitting(true);

    if (!email.includes('@') || !email.includes('.')) {
      setErrorMsg('Invalid email address'); setIsSubmitting(false); return;
    }
    if (username.length < 3 || username.length > 20) {
      setErrorMsg('Username must be between 3 and 20 characters'); setIsSubmitting(false); return;
    }
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(username)) {
      setErrorMsg('Username can only contain letters, numbers, and underscores, and must start with a letter'); setIsSubmitting(false); return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters'); setIsSubmitting(false); return;
    }

    try {
      // Re-check at submit time — the debounced check may be stale or pending.
      if (!(await supabaseService.profile.checkUsernameAvailable(username))) {
        setUsernameAvailable(false);
        setErrorMsg('Username is already taken'); return;
      }
      const signedIn = await onSignUp(email, password, username);
      if (!signedIn) {
        setInfoMsg('Account created. Check your email to confirm it before signing in.');
      }
    } catch (err) {
      const msg = err !== null && typeof err === 'object' && 'message' in err
        ? (err as { message: string }).message
        : String(err);
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuest = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onGuest();
    } catch (err) {
      const msg = err !== null && typeof err === 'object' && 'message' in err
        ? (err as { message: string }).message
        : String(err);
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async (): Promise<void> => {
    setErrorMsg(null);
    if (!email.includes('@') || !email.includes('.')) {
      setErrorMsg('Invalid email address');
      return;
    }
    setIsSubmitting(true);
    try {
      await onForgotPassword(email);
      setForgotSent(true);
    } catch (err) {
      const msg = err !== null && typeof err === 'object' && 'message' in err
        ? (err as { message: string }).message
        : String(err);
      setErrorMsg(msg);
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

  // The page already has its own h1 under a dialog.
  const Heading = onCancel ? 'h2' : 'h1';
  const frameStyle: React.CSSProperties = {
    height: '100%', display: 'grid', placeItems: 'center',
    padding: 40,
    background: 'radial-gradient(800px 500px at 50% 0%, rgba(59,130,246,.10), transparent 70%)',
  };
  const card = (
    <>
      <div style={{
        width: 'min(420px, 100%)',
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r-xl)',
        padding: 32,
        boxShadow: 'var(--shadow-lg)',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(140deg,#3B82F6,#8B5CF6)',
            display: 'grid', placeItems: 'center',
            boxShadow: '0 4px 20px rgba(59,130,246,.4)',
          }}>
            <span style={{ fontWeight: 800, color: '#fff', fontSize: 20 }}>U</span>
          </div>
          <div>
            <Heading id="login-title" style={{ margin: 0, fontWeight: 800, fontSize: 18, letterSpacing: '-.01em' }}>Ultimate</Heading>
            <div className="t-cap">Tic Tac Toe</div>
          </div>
        </div>

        <TabList
          id="login"
          label={t('a11y.loginMethod')}
          tabs={tabs.map((k) => ({ key: k, label: t(TAB_LABEL_KEYS[k]) }))}
          value={tab}
          onChange={handleTabChange}
          style={{ display: 'flex', background: 'var(--surface-2)', borderRadius: 8, padding: 3, marginBottom: 20 }}
          tabClassName={(on) => `seg-tab${on ? ' active' : ''}`}
        />

        <TabPanel id="login" value={tab}>
        {tab === 'guest' ? (
          <form onSubmit={(e) => void handleGuest(e)}>
            <div className="t-tag" style={{ marginBottom: 8 }}>Guest Mode</div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
              Play without an account. Your progress will not be saved and you cannot play ranked matches.
            </div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
              A guest name will be generated for you automatically.
            </div>
            {errorMsg && (
              <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{errorMsg}</div>
            )}
            <button
              type="submit"
              className="btn primary lg"
              style={{ width: '100%' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Loading...' : <>Continue as Guest <Icon name="arrow-r" size={14}/></>}
            </button>
          </form>
        ) : (
          <form onSubmit={tab === 'login' ? handleSignIn : handleSignUp}>
            <div style={{ marginBottom: 12 }}>
              <label htmlFor="login-email" className="t-cap" style={{ marginBottom: 4, display: 'block' }}>
                {tab === 'login' && !forgotPasswordMode ? 'Email or username' : 'Email address'}
              </label>
              <input
                id="login-email"
                className="input"
                placeholder={tab === 'login' && !forgotPasswordMode ? 'player@example.com or player' : 'player@example.com'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {tab === 'register' && (
              <div style={{ marginBottom: 12 }}>
                <label htmlFor="login-username" className="t-cap" style={{ marginBottom: 4, display: 'block' }}>Username</label>
                <input
                  id="login-username"
                  className="input"
                  placeholder="@player"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <div className="row" style={{ marginTop: 4, gap: 6 }}>
                  {checkingUsername && <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Checking...</span>}
                  {!checkingUsername && usernameAvailable === true && (
                    <><Icon name="check" size={12} style={{ color: 'var(--green-text)' }}/><span style={{ fontSize: 11, color: 'var(--green-text)' }}>Username available</span></>
                  )}
                  {!checkingUsername && usernameAvailable === false && (
                    <><Icon name="x" size={12} style={{ color: 'var(--danger-text)' }}/><span style={{ fontSize: 11, color: 'var(--danger-text)' }}>Username taken</span></>
                  )}
                </div>
              </div>
            )}
            {tab === 'login' && forgotPasswordMode ? (
              <>
                {forgotSent ? (
                  <div style={{ color: 'var(--green-text)', fontSize: 13, marginBottom: 16 }}>
                    If that email exists, we&apos;ve sent a reset link.
                  </div>
                ) : (
                  <>
                    <div className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
                      Enter your email above and we&apos;ll send you a link to reset your password.
                    </div>
                    {errorMsg && (
                      <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{errorMsg}</div>
                    )}
                    <button
                      type="button"
                      className="btn primary lg"
                      style={{ width: '100%', marginBottom: 10 }}
                      disabled={isSubmitting}
                      onClick={() => void handleForgotPassword()}
                    >
                      {isSubmitting ? 'Sending...' : 'Send reset link'}
                    </button>
                  </>
                )}
                <button type="button" className="btn ghost" style={{ width: '100%' }} onClick={handleBackToSignIn}>
                  Back to sign in
                </button>
              </>
            ) : (
              <>
                <div style={{ marginBottom: 16 }}>
                  <label htmlFor="login-password" className="t-cap" style={{ marginBottom: 4, display: 'block' }}>Password</label>
                  <input
                    id="login-password"
                    className="input"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {tab === 'register' && (
                    <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                      {[1,2,3,4].map((i) => (
                        <div key={i} style={{
                          flex: 1, height: 3, borderRadius: 2,
                          background: i <= pwStrength
                            ? pwStrength <= 1 ? 'var(--danger)' : pwStrength <= 2 ? 'var(--amber)' : 'var(--green)'
                            : 'var(--card-hi)',
                        }}/>
                      ))}
                    </div>
                  )}
                </div>
                {tab === 'login' && (
                  <div className="row" style={{ marginBottom: 18 }}>
                    <label className="row" style={{ gap: 6, fontSize: 12, color: 'var(--text-2)' }}>
                      <Switch on={rememberMe} onChange={setRememberMe} label="Remember me" />Remember me
                    </label>
                    <div className="spacer" />
                    <button type="button" className="link-btn" style={{ fontSize: 12 }} onClick={() => setForgotPasswordMode(true)}>
                      Forgot?
                    </button>
                  </div>
                )}
                {infoMsg && (
                  <div style={{ color: 'var(--green-text)', fontSize: 12, marginBottom: 10 }}>{infoMsg}</div>
                )}
                {errorMsg && (
                  <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{errorMsg}</div>
                )}
                <button
                  type="submit"
                  className="btn primary lg"
                  style={{ width: '100%', marginBottom: 14 }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Loading...' : <>{tab === 'login' ? 'Sign In' : 'Create Account'} <Icon name="arrow-r" size={14}/></>}
                </button>
                <div className="row" style={{ marginBottom: 14, gap: 10 }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }}/>
                  <span className="t-cap">{t('auth.oauth.orContinueWith')}</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }}/>
                </div>
                <OAuthButtons />
              </>
            )}
          </form>
        )}
        </TabPanel>
        {onCancel && (
          <button type="button" className="btn ghost" style={{ width: '100%', marginTop: 14 }} onClick={onCancel}>
            {t('common.cancel')}
          </button>
        )}
      </div>
    </>
  );
  // Opened over a guest session it is a dialog; otherwise it is the page.
  return onCancel
    ? <DialogFrame labelledBy="login-title" onClose={onCancel} className="fade-in" style={frameStyle}>{card}</DialogFrame>
    : <main className="fade-in" style={frameStyle}>{card}</main>;
}
