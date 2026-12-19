// Account/auth screen. Ported from apps/web/src/app/account/page.tsx — same
// sign-in/sign-up/sign-out flow and cloud match history list, backed by
// useAuthSession + supabaseService (AsyncStorage-backed session storage).
import { useEffect, useState, type FC } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { FormScreen } from '../components/ui/FormScreen';
import { useAuthSession } from '../hooks/useAuthSession';
import { supabaseService } from '../services/supabase.service';
import type { RemoteMatch } from '../types/match.types';
import { touchBox, touchField, touchLink } from '../theme/touch';

interface AccountScreenProps {
  onBack: () => void;
}

export const AccountScreen: FC<AccountScreenProps> = ({ onBack }) => {
  const { session, loading, error, configured, signIn, signUp, signOut } = useAuthSession();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [matches, setMatches] = useState<RemoteMatch[]>([]);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      setMatches([]);
      return;
    }
    void supabaseService.matches
      .getUserMatches(session.userId, { limit: 20 })
      .then(setMatches)
      .catch((err) => setMatchesError(String((err as { message?: string })?.message ?? err)));
  }, [session]);

  if (!configured) {
    return (
      <FormScreen contentStyle={styles.page}>
        <Text style={styles.h1}>Account</Text>
        <Text style={styles.body}>
          Supabase is not configured in this environment. Set EXPO_PUBLIC_SUPABASE_URL and
          EXPO_PUBLIC_SUPABASE_ANON_KEY (see .env.example) to enable sign-in and match history.
        </Text>
        <Pressable style={styles.link} onPress={onBack} accessibilityRole="button" accessibilityLabel="Back">
          <Text style={styles.linkText}>&larr; Back</Text>
        </Pressable>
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
        <Pressable style={styles.btnSecondary} onPress={() => void signOut()} accessibilityRole="button">
          <Text style={styles.btnSecondaryText}>Sign out</Text>
        </Pressable>

        <View style={{ width: '100%', maxWidth: 480, gap: 8 }}>
          <Text style={styles.h2}>Match history</Text>
          {matchesError && <Text style={[styles.caption, { color: colors.redHi }]}>{matchesError}</Text>}
          {matches.length === 0 && !matchesError && <Text style={styles.caption}>No saved matches yet.</Text>}
          {matches.map((m) => (
            <View key={m.id} style={styles.matchRow}>
              <Text style={styles.body}>
                {m.playerXName} vs {m.playerOName} — {m.result.toUpperCase()} ({m.mode}, {m.totalMoves} moves)
              </Text>
            </View>
          ))}
        </View>

        <Pressable style={styles.link} onPress={onBack} accessibilityRole="button" accessibilityLabel="Back">
          <Text style={styles.linkText}>&larr; Back</Text>
        </Pressable>
      </FormScreen>
    );
  }

  const submit = async (): Promise<void> => {
    if (mode === 'signIn') {
      await signIn(email, password).catch(() => {});
    } else {
      await signUp(email, password, username).catch(() => {});
    }
  };

  return (
    <FormScreen contentStyle={styles.page}>
      <Text style={styles.h1}>{mode === 'signIn' ? 'Sign in' : 'Create account'}</Text>
      <View style={styles.form}>
        {mode === 'signUp' && (
          <TextInput
            style={styles.input}
            placeholder="Username"
            accessibilityLabel="Username"
            placeholderTextColor={colors.text3}
            value={username}
            onChangeText={setUsername}
          />
        )}
        <TextInput
          style={styles.input}
          placeholder="Email"
            accessibilityLabel="Email"
          placeholderTextColor={colors.text3}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
            accessibilityLabel="Password"
          placeholderTextColor={colors.text3}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <Pressable style={styles.btn} onPress={() => void submit()} accessibilityRole="button">
          <Text style={styles.btnText}>{mode === 'signIn' ? 'Sign in' : 'Sign up'}</Text>
        </Pressable>
        <Pressable style={styles.btnSecondary} accessibilityRole="button" onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}>
          <Text style={styles.btnSecondaryText}>
            {mode === 'signIn' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
          </Text>
        </Pressable>
        {error && <Text style={[styles.caption, { color: colors.redHi }]}>{error}</Text>}
        <Pressable style={styles.link} onPress={onBack} accessibilityRole="button" accessibilityLabel="Back">
          <Text style={styles.linkText}>&larr; Back</Text>
        </Pressable>
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  form: { width: '100%', maxWidth: 320, gap: 12 },
  h1: { color: colors.text, fontSize: 24, fontWeight: '700' },
  h2: { color: colors.text, fontSize: 18, fontWeight: '600' },
  body: { color: colors.text, fontSize: 14, textAlign: 'center' },
  caption: { color: colors.text3, fontSize: 12, textAlign: 'center' },
  input: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    color: colors.text,
    padding: 10,
    ...touchField,
  },
  btn: { ...touchBox, backgroundColor: colors.blueFill, borderRadius: radii.sm, paddingVertical: 12, paddingHorizontal: 20, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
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
  link: touchLink,
  linkText: { color: colors.text2, textAlign: 'center' },
  matchRow: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, padding: 10 },
});
