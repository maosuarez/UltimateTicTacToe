// Google / GitHub sign-in buttons (add-oauth-social-login). The flow runs in an
// in-app browser session; closing it resolves as "cancelled" with no session.
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import type { OAuthProvider } from '../../types/user.types';
import { useOAuth } from '../../hooks/useOAuth';

const PROVIDERS: OAuthProvider[] = ['google', 'github'];

export const OAuthButtons: FC = () => {
  const { t } = useTranslation();
  const { pending, error, signIn } = useOAuth();

  return (
    <View style={styles.wrap}>
      <Text style={styles.divider}>{t('auth.oauth.orContinueWith')}</Text>
      {PROVIDERS.map((p) => (
        <Pressable
          key={p}
          accessibilityRole="button"
          accessibilityState={{ disabled: pending !== null }}
          style={[styles.btn, pending !== null && styles.btnDisabled]}
          disabled={pending !== null}
          onPress={() => void signIn(p)}
        >
          <Text style={styles.btnText}>{pending === p ? t('auth.oauth.waiting') : t(`auth.oauth.${p}`)}</Text>
        </Pressable>
      ))}
      {error && <Text accessibilityRole="alert" style={styles.error}>{t(`auth.oauth.errors.${error}`)}</Text>}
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
