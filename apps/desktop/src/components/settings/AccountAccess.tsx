import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { OAuthProvider } from '@/types/user.types';
import { useUserStore } from '@/stores/userStore';
import { supabaseService } from '@/services/supabase.service';
import { Icon } from '@/components/ui';
import { useLoad } from '@/hooks/useLoad';
import { useOAuth } from '@/hooks/useOAuth';
import { errorKeyOf } from '@/utils/errorMessage';
import { SettingsGroup, SettingsRow } from './SettingsGroup';

const PROVIDERS: ReadonlyArray<{ id: OAuthProvider; name: string }> = [{ id: 'google', name: 'Google' }, { id: 'github', name: 'GitHub' }];
const MIN_PASSWORD = 8;

/** How the account is entered: Google, GitHub and the password. */
export function AccountAccess({ userId }: { userId: string | null }): ReactElement {
  const { t } = useTranslation();
  const { pending, error, link, cancel } = useOAuth();
  const linked = useLoad(userId, async () => supabaseService.auth.getLinkedProviders());
  const { reload } = linked;
  // The round trip through the browser ended, so the list may have grown.
  useEffect(() => { if (pending === null) reload(); }, [pending, reload]);

  return (
    <SettingsGroup title={t('settings.account.access')}>
      {PROVIDERS.map(({ id, name }) => (
        <SettingsRow key={id} label={name}
          desc={pending === id ? t('auth.oauth.waitingBrowser') : undefined}
          control={linked.data?.includes(id)
            ? <span className="chip green"><Icon name="check" size={11} />{t('settings.account.linked')}</span>
            : pending === id
              ? <button type="button" className="btn sm" onClick={cancel}>{t('common.cancel')}</button>
              // Until the list arrives nobody knows if it is linked: clicking would be a guess.
              : <button type="button" className="btn sm" disabled={linked.data === null || pending !== null} onClick={() => void link(id)}><Icon name={id} size={13} />{t(id === 'google' ? 'auth.oauth.linkGoogle' : 'auth.oauth.linkGithub')}</button>} />
      ))}
      {error && <div role="alert" className="settings-error">{t(`auth.oauth.errors.${error}`)}</div>}
      <PasswordRow />
    </SettingsGroup>
  );
}

function PasswordRow(): ReactElement {
  const { t } = useTranslation();
  const updatePassword = useUserStore((s) => s.updatePassword);
  const [state, setState] = useState<'closed' | 'open' | 'saving' | 'saved'>('closed');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const close = (next: 'closed' | 'saved'): void => { setPassword(''); setError(null); setState(next); };
  const save = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (state === 'saving') return;
    if (password.length < MIN_PASSWORD) { setError('settings.account.passwordShort'); return; }
    setState('saving');
    setError(null);
    try {
      await updatePassword(password);
      close('saved');
    } catch (err) {
      console.error('[settings] password not changed:', err);
      setError(errorKeyOf(err));
      setState('open');
    }
  };

  if (state === 'closed' || state === 'saved') {
    return (
      <SettingsRow last label={t('auth.password')} desc={state === 'saved' ? t('settings.account.passwordSaved') : undefined}
        control={<button type="button" className="btn sm" onClick={() => setState('open')}>{t('settings.account.changePassword')}</button>} />
    );
  }
  return (
    <form className="password-form" onSubmit={(e) => void save(e)}>
      <input className="input" type="password" autoFocus autoComplete="new-password" aria-label={t('settings.account.newPassword')} placeholder={t('settings.account.newPassword')} value={password} disabled={state === 'saving'} onChange={(e) => setPassword(e.target.value)} />
      <button type="button" className="btn ghost sm" disabled={state === 'saving'} onClick={() => close('closed')}>{t('common.cancel')}</button>
      <button type="submit" className="btn primary sm" disabled={state === 'saving'}>{t('common.save')}</button>
      {error !== null && <div role="alert" className="settings-error">{t(error)}</div>}
    </form>
  );
}
