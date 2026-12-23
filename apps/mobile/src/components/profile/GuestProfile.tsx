import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useAuthSession } from '../../hooks/useAuthSession';
import { useSignOutConfirm } from '../../hooks/useSignOutConfirm';
import { CredentialsForm, type CredentialsMode } from '../auth/CredentialsForm';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { Segmented } from '../ui/Segmented';
import { ProfileHeader } from './ProfileHeader';

/** Signing in, or creating the account, without leaving Profile. */
export const GuestSignIn: FC<{ name: string }> = ({ name }) => {
  const { t } = useTranslation();
  const { configured, signIn, signUp } = useAuthSession();
  const [mode, setMode] = useState<CredentialsMode>('signIn');
  return (
    <>
      <ProfileHeader name={name} meta={t('profile.playingAsGuest')} />
      <View style={styles.card}>
        {configured ? (
          <>
            <Text style={styles.why}>{t('profile.whyAccount')}</Text>
            <Segmented role="tab" label={t('login.choose')} value={mode} onChange={setMode} options={[{ value: 'signIn', label: t('login.signIn') }, { value: 'signUp', label: t('login.signUp') }]} />
            <CredentialsForm mode={mode} onSignIn={signIn} onSignUp={signUp} showOAuth />
          </>
        ) : <Text style={styles.why}>{t('account.notConfigured')}</Text>}
      </View>
    </>
  );
};

/** The way out of a guest session. */
export const GuestSession: FC = () => {
  const { t } = useTranslation();
  const signOut = useSignOutConfirm();
  return (
    <>
      <ListGroup title={t('settings.session')}><ListRow icon="log-out" label={t('settings.signOut')} onPress={signOut.ask} danger /></ListGroup>
      {signOut.dialog}
    </>
  );
};

const styles = StyleSheet.create({
  card: { gap: 14, padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl },
  why: { color: colors.text2, fontSize: 14, lineHeight: 20 },
});
