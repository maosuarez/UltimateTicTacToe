// Account screen: who is signed in and their latest matches, or the sign-in form.
import { useState, type FC, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { FormScreen } from '../components/ui/FormScreen';
import { useAuthSession } from '../hooks/useAuthSession';
import { SignedInAccount } from '../components/account/SignedInAccount';
import { Reveal } from '../components/ui/Reveal';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { touchBox } from '../theme/touch';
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

  let title = t('account.title');
  let body: ReactElement;
  if (!configured) {
    body = <Text style={styles.body}>{t('account.notConfigured')}</Text>;
  } else if (loading) {
    body = <ActivityIndicator color={colors.blue} />;
  } else if (session) {
    body = <SignedInAccount key={session.userId} session={session} onNavigate={onNavigate} />;
  } else {
    title = mode === 'signIn' ? t('account.signIn') : t('account.createAccount');
    body = (
      <Reveal style={styles.form}>
        <CredentialsForm mode={mode} onSignIn={signIn} onSignUp={signUp} />
        <Pressable style={({ pressed }) => [styles.btnSecondary, pressed && styles.pressed]} accessibilityRole="button" onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}>
          <Text style={styles.btnSecondaryText}>
            {mode === 'signIn' ? t('account.needAccount') : t('account.haveAccount')}
          </Text>
        </Pressable>
      </Reveal>
    );
  }

  return (
    <View style={styles.page}>
      <ScreenHeader title={title} onBack={onBack} />
      <FormScreen contentStyle={styles.content}>{body}</FormScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24 },
  form: { width: '100%', maxWidth: 360, alignSelf: 'center', gap: 12 },
  body: { color: colors.text, fontSize: 14, textAlign: 'center' },
  btnSecondary: {
    ...touchBox,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  pressed: { backgroundColor: colors.cardHi },
  btnSecondaryText: { color: colors.text },
});
