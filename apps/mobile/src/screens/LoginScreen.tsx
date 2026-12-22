// Auth gate screen — Sign In / Sign Up / Guest, gating the navigation root
// (App.tsx) before HomeScreen or any game screen is reachable. Laid out like Home:
// the board takes the height the form leaves, and the form stays by the thumb.
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { PrivacyLink } from '../components/ui/PrivacyLink';
import { FormScreen } from '../components/ui/FormScreen';
import { Segmented } from '../components/ui/Segmented';
import { DemoArea } from '../components/home/DemoArea';
import { CredentialsForm } from '../components/auth/CredentialsForm';
import { GuestForm } from '../components/auth/GuestForm';
import { GUTTER, MAX_FORM } from '../theme/layout';

interface LoginScreenProps {
  onSignIn: (identifier: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string, username: string) => Promise<void>;
  onGuest: (name: string) => void;
}

type LoginTab = 'signIn' | 'signUp' | 'guest';
const TABS: LoginTab[] = ['signIn', 'signUp', 'guest'];

export const LoginScreen: FC<LoginScreenProps> = ({ onSignIn, onSignUp, onGuest }) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<LoginTab>('signIn');

  return (
    <FormScreen contentStyle={styles.page}>
      <Text style={styles.title} accessibilityRole="header">Ultimate Tic Tac Toe</Text>
      <DemoArea />
      <View style={styles.form}>
        <Segmented role="tab" label={t('login.choose')} value={tab} onChange={setTab} options={TABS.map((value) => ({ value, label: t(`login.${value}`) }))} />
        {tab === 'guest' ? <GuestForm onGuest={onGuest} /> : <CredentialsForm mode={tab} onSignIn={onSignIn} onSignUp={onSignUp} showOAuth />}
        <PrivacyLink />
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  page: { gap: 10, paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 4 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  form: { width: '100%', maxWidth: MAX_FORM, alignSelf: 'center', gap: 10 },
});
