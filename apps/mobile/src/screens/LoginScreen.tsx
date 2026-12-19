// Auth gate screen — Sign In / Sign Up / Guest, gating the navigation root
// (App.tsx) before HomeScreen or any game screen is reachable. Mirrors the
// three-tab shape of apps/desktop's ViewLogin / apps/web's ViewLogin, scoped
// to what this app's auth layer actually supports today (no live username
// check or password-strength meter — apps/mobile has no profile-fetching
// service yet, unlike desktop/web).
import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { FormScreen } from '../components/ui/FormScreen';
import { touchBox, touchField } from '../theme/touch';
import { OAuthButtons } from '../components/auth/OAuthButtons';
import { errorMessageOf } from '../utils/errorMessage';

interface LoginScreenProps {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string, username: string) => Promise<void>;
  onGuest: (name: string) => void;
}

type LoginTab = 'signIn' | 'signUp' | 'guest';

const TAB_LABELS: Record<LoginTab, string> = {
  signIn: 'Sign In',
  signUp: 'Sign Up',
  guest: 'Guest',
};

export const LoginScreen: FC<LoginScreenProps> = ({ onSignIn, onSignUp, onGuest }) => {
  const [tab, setTab] = useState<LoginTab>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [guestName, setGuestName] = useState('Guest_7H2K');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTabChange = (k: LoginTab): void => {
    setTab(k);
    setErrorMsg(null);
  };

  const submit = async (): Promise<void> => {
    setErrorMsg(null);

    if (!email.includes('@') || !email.includes('.')) {
      setErrorMsg('Invalid email address');
      return;
    }
    if (tab === 'signUp' && (username.length < 3 || username.length > 20)) {
      setErrorMsg('Username must be between 3 and 20 characters');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters');
      return;
    }

    setIsSubmitting(true);
    try {
      if (tab === 'signIn') {
        await onSignIn(email, password);
      } else {
        await onSignUp(email, password, username);
      }
    } catch (err) {
      console.warn('[login] failed:', err);
      setErrorMsg(errorMessageOf(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormScreen contentStyle={styles.page}>
      <View style={styles.card}>
        <View style={styles.logoRow}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>U</Text>
          </View>
          <View>
            <Text style={styles.brand}>Ultimate</Text>
            <Text style={styles.caption}>Tic Tac Toe</Text>
          </View>
        </View>

        <View style={styles.tabs}>
          {(['signIn', 'signUp', 'guest'] as LoginTab[]).map((k) => (
            <Pressable key={k} style={[styles.tab, tab === k && styles.tabActive]} onPress={() => handleTabChange(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
              <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>{TAB_LABELS[k]}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'guest' ? (
          <>
            <Text style={styles.label}>Temporary display name</Text>
            <TextInput style={styles.input} value={guestName} onChangeText={setGuestName} placeholderTextColor={colors.text3} accessibilityLabel="Temporary display name" />
            <Text style={styles.caption}>Play without an account. Your progress will not be saved and you cannot play ranked matches.</Text>
            <Pressable style={styles.btn} onPress={() => onGuest(guestName || 'Guest_7H2K')} accessibilityRole="button">
              <Text style={styles.btnText}>Continue as Guest</Text>
            </Pressable>
          </>
        ) : (
          <>
            {tab === 'signUp' && (
              <>
                <Text style={styles.label}>Username</Text>
                <TextInput style={styles.input} value={username} onChangeText={setUsername} placeholderTextColor={colors.text3} autoCapitalize="none" accessibilityLabel="Username" />
              </>
            )}
            <Text style={styles.label}>Email address</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="player@example.com"
              placeholderTextColor={colors.text3}
              autoCapitalize="none"
              keyboardType="email-address"
              accessibilityLabel="Email address"
            />
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={colors.text3}
              secureTextEntry
              accessibilityLabel="Password"
            />
            {errorMsg && <Text style={styles.error} accessibilityRole="alert">{errorMsg}</Text>}
            <Pressable style={styles.btn} onPress={() => void submit()} disabled={isSubmitting} accessibilityRole="button">
              <Text style={styles.btnText}>{isSubmitting ? 'Loading...' : tab === 'signIn' ? 'Sign In' : 'Create Account'}</Text>
            </Pressable>
            <OAuthButtons />
          </>
        )}
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 24, gap: 4 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  logo: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.blueFill, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#fff', fontWeight: '800', fontSize: 20 },
  brand: { color: colors.text, fontWeight: '800', fontSize: 18 },
  caption: { color: colors.text3, fontSize: 12, marginBottom: 12 },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: 8, padding: 3, marginBottom: 16, gap: 4 },
  tab: { ...touchBox, flex: 1, paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  tabActive: { backgroundColor: colors.cardHi },
  tabText: { color: colors.text3, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: colors.text },
  label: { color: colors.text3, fontSize: 11, textTransform: 'uppercase', marginBottom: 4, marginTop: 8 },
  input: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, color: colors.text, padding: 10, ...touchField },
  error: { color: colors.redHi, fontSize: 12, marginTop: 8 },
  btn: { ...touchBox, backgroundColor: colors.blueFill, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center', marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
});
