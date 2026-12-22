// Account screen: who is signed in and their latest matches, or the sign-in form.
import { useState, type FC, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, StyleSheet, ActivityIndicator } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { FormScreen } from '../components/ui/FormScreen';
import { useAuthSession } from '../hooks/useAuthSession';
import { SignedInAccount } from '../components/account/SignedInAccount';
import { Reveal } from '../components/ui/Reveal';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { Segmented } from '../components/ui/Segmented';
import { GUTTER, MAX_FORM } from '../theme/layout';
import { CredentialsForm } from '../components/auth/CredentialsForm';
import type { Screen } from '../types/navigation.types';

interface AccountScreenProps {
  onBack: () => void;
  onNavigate: (screen: Screen) => void;
}

export const AccountScreen: FC<AccountScreenProps> = ({ onBack, onNavigate }) => {
  const { t } = useTranslation();
  const { session, loading, configured, signIn, signUp } = useAuthSession();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');

  let body: ReactElement;
  if (!configured) {
    body = <Text style={styles.body}>{t('account.notConfigured')}</Text>;
  } else if (loading) {
    body = <ActivityIndicator style={styles.wait} color={colors.blue} />;
  } else if (session) {
    body = <SignedInAccount key={session.userId} session={session} onNavigate={onNavigate} />;
  } else {
    body = (
      <Reveal style={styles.form}>
        <Segmented role="tab" label={t('login.choose')} value={mode} onChange={setMode} options={[{ value: 'signIn', label: t('login.signIn') }, { value: 'signUp', label: t('login.signUp') }]} />
        <CredentialsForm mode={mode} onSignIn={signIn} onSignUp={signUp} />
      </Reveal>
    );
  }

  return (
    <FormScreen header={<ScreenHeader title={t('account.title')} onBack={onBack} />} contentStyle={styles.content}>{body}</FormScreen>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER, paddingBottom: 16 },
  form: { width: '100%', maxWidth: MAX_FORM, alignSelf: 'center', gap: 16 },
  wait: { flex: 1 },
  body: { color: colors.text2, fontSize: 15, lineHeight: 22, textAlign: 'center' },
});
