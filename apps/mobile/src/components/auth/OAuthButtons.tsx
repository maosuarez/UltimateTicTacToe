// Google / GitHub sign-in buttons (add-oauth-social-login). The flow runs in an
// in-app browser session; closing it resolves as "cancelled" with no session.
import type { FC } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import type { OAuthErrorCode, OAuthProvider } from '../../types/user.types';
import { useOAuth } from '../../hooks/useOAuth';

const LABELS: Record<OAuthProvider, string> = {
  google: 'Continue with Google',
  github: 'Continue with GitHub',
};

const ERRORS: Record<OAuthErrorCode, string> = {
  cancelled: 'Sign-in was cancelled.',
  already_linked: 'That account is already linked to another user.',
  invalid_callback: 'The sign-in link is invalid or expired. Try again.',
  failed: "Couldn't sign in with that provider. Try again.",
};

const PROVIDERS: OAuthProvider[] = ['google', 'github'];

export const OAuthButtons: FC = () => {
  const { pending, error, signIn } = useOAuth();

  return (
    <View style={styles.wrap}>
      <Text style={styles.divider}>Or continue with</Text>
      {PROVIDERS.map((p) => (
        <Pressable
          key={p}
          accessibilityRole="button"
          accessibilityState={{ disabled: pending !== null }}
          style={[styles.btn, pending !== null && styles.btnDisabled]}
          disabled={pending !== null}
          onPress={() => void signIn(p)}
        >
          <Text style={styles.btnText}>{pending === p ? 'Waiting for browser…' : LABELS[p]}</Text>
        </Pressable>
      ))}
      {error && <Text accessibilityRole="alert" style={styles.error}>{ERRORS[error]}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginTop: 14, gap: 8 },
  divider: { color: colors.text3, fontSize: 11, textAlign: 'center', textTransform: 'uppercase' },
  btn: { ...touchBox, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, borderRadius: radii.md, alignItems: 'center' },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: colors.text, fontWeight: '600' },
  error: { color: colors.redHi, fontSize: 12 },
});
