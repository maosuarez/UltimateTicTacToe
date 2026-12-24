'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AccountAccess } from '@/components/settings/AccountAccess';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { useUserStore } from '@/stores/userStore';
import { UsernameEditor } from '@/components/profile/UsernameEditor';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePlayerName } from '@/hooks/usePlayerName';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { SettingsPrivacy } from './SettingsPrivacy';

export function SettingsAccount(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { session, isGuest, signOut } = useAuthSession();
  const playerName = usePlayerName();
  const { profile } = useCurrentUser();
  const updateUsername = useUserStore((s) => s.updateUsername);

  const handleSignOut = (): void => {
    void signOut();
    router.push('/');
  };

  if (isGuest || !session) {
    return (
      <div>
        <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.account.title')}</h1>
        <SettingsGroup title={t('settings.account.currentSession')}>
          <SettingsRow
            label={t('settings.account.guestMode')}
            desc={t('settings.account.guestPlayingAs', { name: playerName })}
            last
            control={
              <button className="btn sm primary" onClick={handleSignOut}>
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
        <SettingsPrivacy />
      </div>
    );
  }

  const email = session.email;
  const rating = profile?.rating ?? '—';

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.account.title')}</h1>
      <SettingsGroup title={t('settings.account.profile')}>
        <SettingsRow
          label={t('settings.account.email')}
          desc={t(session.emailConfirmed ? 'settings.account.emailVerified' : 'settings.account.emailUnverified', { email })}
          control={<span className="t-mono" style={{ color: 'var(--text-2)', overflowWrap: 'anywhere' }}>{email}</span>}
        />
        {profile && (
          <SettingsRow
            label={t('settings.account.username')}
            desc={t('settings.account.usernameDesc')}
            control={<UsernameEditor username={profile.username} onSave={(name) => updateUsername(profile, name)} />}
          />
        )}
        <SettingsRow label={t('settings.account.eloRating')} last control={<span className="t-mono">{rating}</span>} />
      </SettingsGroup>
      <AccountAccess userId={session.userId} />
      <SettingsGroup title={t('settings.account.session')}>
        <SettingsRow
          label={t('settings.account.signOut')}
          desc={t('settings.account.signOutDesc')}
          last
          control={
            <button className="btn sm" onClick={handleSignOut}>
              {t('settings.account.signOut')}
            </button>
          }
        />
      </SettingsGroup>
      <SettingsPrivacy canDelete />
    </div>
  );
}
