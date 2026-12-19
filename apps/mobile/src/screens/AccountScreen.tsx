// Account/auth screen. Ported from apps/web/src/app/account/page.tsx — same
// sign-in/sign-up/sign-out flow and cloud match history list, backed by
// useAuthSession + supabaseService (AsyncStorage-backed session storage).
import { useState, type FC } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { FormScreen } from '../components/ui/FormScreen';
import { useAuthSession } from '../hooks/useAuthSession';
import { useSignOutConfirm } from '../hooks/useSignOutConfirm';
import { CloudMatchList } from '../components/account/CloudMatchList';
import { touchBox } from '../theme/touch';
import { BackLink } from '../components/ui/BackLink';
import { CredentialsForm } from '../components/auth/CredentialsForm';

interface AccountScreenProps {
  onBack: () => void;
}

export const AccountScreen: FC<AccountScreenProps> = ({ onBack }) => {
  const { session, loading, configured, signIn, signUp } = useAuthSession();
  const signOut = useSignOutConfirm();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  if (!configured) {
    return (
      <FormScreen contentStyle={styles.page}>
        <Text style={styles.h1}>Account</Text>
        <Text style={styles.body}>
          Supabase is not configured in this environment. Set EXPO_PUBLIC_SUPABASE_URL and
          EXPO_PUBLIC_SUPABASE_ANON_KEY (see .env.example) to enable sign-in and match history.
        </Text>
        <BackLink label="Back" accessibilityLabel="Back" onPress={onBack} />
      </FormScreen>
    );
  }

  if (loading) {
    return (
      <FormScreen contentStyle={styles.page}>
        <ActivityIndicator color={colors.blue} />
      </FormScreen>
    );
  }

  if (session) {
    return (
      <FormScreen contentStyle={styles.page}>
        <Text style={styles.h1}>Account</Text>
        <Text style={styles.body}>Signed in as {session.email}</Text>
        <Pressable style={styles.btnSecondary} onPress={signOut.ask} accessibilityRole="button">
          <Text style={styles.btnSecondaryText}>Sign out</Text>
        </Pressable>
        {signOut.dialog}

        <CloudMatchList userId={session.userId} />

        <BackLink label="Back" accessibilityLabel="Back" onPress={onBack} />
      </FormScreen>
    );
  }

  return (
    <FormScreen contentStyle={styles.page}>
      <Text style={styles.h1}>{mode === 'signIn' ? 'Sign in' : 'Create account'}</Text>
      <View style={styles.form}>
        <CredentialsForm mode={mode} onSignIn={signIn} onSignUp={signUp} />
        <Pressable style={styles.btnSecondary} accessibilityRole="button" onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}>
          <Text style={styles.btnSecondaryText}>
            {mode === 'signIn' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
          </Text>
        </Pressable>
        <BackLink label="Back" accessibilityLabel="Back" onPress={onBack} />
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  form: { width: '100%', maxWidth: 320, gap: 12 },
  h1: { color: colors.text, fontSize: 24, fontWeight: '700' },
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
  btnSecondaryText: { color: colors.text },
});
