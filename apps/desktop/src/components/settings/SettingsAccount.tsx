import React from 'react';
import { useTranslation } from 'react-i18next';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { useUserStore } from '@/stores/userStore';
import { useNetworkStore } from '@/stores/network.store';
import { useMatchStore } from '@/stores/matchStore';
import { UsernameEditor } from '@/components/settings/UsernameEditor';
import { AccountAccess } from '@/components/settings/AccountAccess';
import { DeleteAccount } from '@/components/settings/DeleteAccount';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';

export function SettingsAccount(): React.ReactElement {
  const { t } = useTranslation();
  const { session, profile, isGuest, guestName, updateUsername, openLogin, requestSignOut } = useUserStore();
  // Signing in swaps the user id, which would orphan an online room or match.
  const hasOnlineRoom = useNetworkStore((s) => s.roomCode !== null);
  const hasActiveMatch = useMatchStore((s) => s.activeMatch !== null && s.activeMatch.result === null);
  const signInBlocked = hasOnlineRoom || hasActiveMatch;

  if (isGuest) {
    const name = guestName ?? t('auth.guest');
    return (
      <div>
        <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.account.title')}</h1>
        <SettingsGroup title={t('settings.account.currentSession')}>
          <SettingsRow
            label={t('settings.account.guestMode')}
            desc={signInBlocked ? t('settings.account.signInBlocked') : t('settings.account.guestPlayingAs', { name })}
            last
            control={
              <button className="btn sm primary" disabled={signInBlocked} onClick={openLogin}>
                {t('settings.account.signIn')}
              </button>
            }
          />
        </SettingsGroup>
        {session?.isAnonymous && (
          <SettingsGroup title={t('auth.oauth.linkTitle')}>
            <div style={{ padding: '14px 18px' }}>
              <div className="t-cap" style={{ marginBottom: 10 }}>{t('auth.oauth.linkHint')}</div>
              <OAuthButtons mode="link" />
            </div>
          </SettingsGroup>
        )}
      </div>
    );
  }

  const email = session?.email ?? '—';
  const rating = profile?.rating ?? '—';

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.account.title')}</h1>
      <SettingsGroup title={t('settings.account.profile')}>
        <SettingsRow
          label={t('settings.account.email')}
          desc={t('settings.account.emailVerified', { email })}
          control={<span className="t-mono" style={{ color: 'var(--text-2)' }}>{email}</span>}
        />
        {profile && (
          <SettingsRow
            label={t('settings.account.username')}
            desc={t('settings.account.usernameDesc')}
            control={<UsernameEditor username={profile.username} onSave={updateUsername} />}
          />
        )}
        <SettingsRow
          label={t('settings.account.eloRating')}
          last
          control={<span className="t-mono">{rating}</span>}
        />
      </SettingsGroup>
      <AccountAccess userId={session?.userId ?? null} />
      <SettingsGroup title={t('settings.account.session')}>
        <SettingsRow
          label={t('settings.account.signOut')}
          desc={t('settings.account.signOutDesc')}
          control={
            <button className="btn sm" onClick={requestSignOut}>
              {t('settings.account.signOut')}
            </button>
          }
        />
        <DeleteAccount />
      </SettingsGroup>
    </div>
  );
}
