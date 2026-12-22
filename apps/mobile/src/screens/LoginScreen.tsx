// Auth gate screen — Sign In / Sign Up / Guest, gating the navigation root
// (App.tsx) before HomeScreen or any game screen is reachable. Mirrors the
// three-tab shape of apps/desktop's ViewLogin / apps/web's ViewLogin.
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { PrivacyLink } from '../components/ui/PrivacyLink';
import { FormScreen } from '../components/ui/FormScreen';
import { touchBox } from '../theme/touch';
import { CredentialsForm } from '../components/auth/CredentialsForm';
import { GuestForm } from '../components/auth/GuestForm';

interface LoginScreenProps {
  onSignIn: (identifier: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string, username: string) => Promise<void>;
  onGuest: (name: string) => void;
}

type LoginTab = 'signIn' | 'signUp' | 'guest';

export const LoginScreen: FC<LoginScreenProps> = ({ onSignIn, onSignUp, onGuest }) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<LoginTab>('signIn');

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
            <Pressable key={k} style={[styles.tab, tab === k && styles.tabActive]} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
              <Text style={[styles.tabText, tab === k && styles.tabTextActive]} numberOfLines={1}>{t(`login.${k}`)}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'guest' ? <GuestForm onGuest={onGuest} /> : <CredentialsForm mode={tab} onSignIn={onSignIn} onSignUp={onSignUp} showOAuth />}
        <PrivacyLink />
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
});
