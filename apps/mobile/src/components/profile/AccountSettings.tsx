import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { supabaseService } from '../../services/supabase.service';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDeleteAccount } from '../../hooks/useDeleteAccount';
import { useSignOutConfirm } from '../../hooks/useSignOutConfirm';
import { useUserStore } from '../../stores/userStore';
import { ProviderLogo } from '../auth/ProviderLogo';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { PasswordForm } from './PasswordForm';

const PROVIDERS = [{ id: 'google', name: 'Google' }, { id: 'github', name: 'GitHub' }] as const;

/** How the account is entered, and the ways out of it. */
export const AccountSettings: FC<{ userId: string }> = ({ userId }) => {
  const { t } = useTranslation();
  const { oauthPending, oauthError, linkIdentity } = useUserStore();
  const linked = useAsyncData(() => supabaseService.auth.getLinkedProviders(), true, [userId]);
  const signOut = useSignOutConfirm();
  const deletion = useDeleteAccount();
  const [password, setPassword] = useState<'closed' | 'open' | 'saved'>('closed');

  return (
    <>
      <ListGroup title={t('settings.account')}>
        {PROVIDERS.map(({ id, name }) => {
          const on = linked.data?.includes(id) ?? false;
          return (
            <ListRow
              key={id}
              leading={<ProviderLogo provider={id} />}
              label={on ? name : t('settings.link', { name })}
              // Until the list arrives nobody knows if it is linked: tapping would be a guess.
              disabled={linked.data === null || oauthPending !== null}
              onPress={() => { if (!on) void linkIdentity(id).then((done) => { if (done) linked.reload(); }); }}
              value={on ? <Text style={styles.on}>{t('settings.linked')}</Text> : oauthPending === id ? t('auth.oauth.waiting') : undefined}
              opens={!on}
            />
          );
        })}
        {password === 'open'
          ? <PasswordForm onCancel={() => setPassword('closed')} onSaved={() => setPassword('saved')} />
          : <ListRow icon="key" label={t('settings.changePassword')} onPress={() => setPassword('open')} value={password === 'saved' ? <Text style={styles.on} accessibilityLiveRegion="polite">{t('settings.passwordSaved')}</Text> : undefined} opens />}
        <ListRow icon="log-out" label={t('settings.signOut')} onPress={signOut.ask} danger />
        <ListRow icon="trash" label={t('deleteAccount.action')} onPress={deletion.ask} danger />
      </ListGroup>
      {oauthError ? <Text style={styles.error} accessibilityRole="alert">{t(`auth.oauth.errors.${oauthError}`)}</Text> : null}
      {signOut.dialog}
      {deletion.dialog}
    </>
  );
};

const styles = StyleSheet.create({
  on: { color: colors.green, fontSize: 14, fontWeight: '700' },
  error: { color: colors.redHi, fontSize: 14, lineHeight: 20 },
});
