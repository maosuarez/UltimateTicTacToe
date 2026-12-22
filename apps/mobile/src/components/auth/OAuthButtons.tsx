// Google / GitHub sign-in buttons (add-oauth-social-login). The flow runs in an
// in-app browser session; closing it resolves as "cancelled" with no session.
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { Button } from '../ui/Button';
import { ProviderLogo } from './ProviderLogo';
import type { OAuthProvider } from '../../types/user.types';
import { useOAuth } from '../../hooks/useOAuth';

const PROVIDERS: OAuthProvider[] = ['google', 'github'];
const NAME: Record<OAuthProvider, string> = { google: 'Google', github: 'GitHub' };

export const OAuthButtons: FC = () => {
  const { t } = useTranslation();
  const { pending, error, signIn } = useOAuth();

  return (
    <View style={styles.wrap}>
      <Text style={styles.divider}>{t('auth.oauth.orContinueWith')}</Text>
      <View style={styles.row}>
        {PROVIDERS.map((p) => (
          <Button
            key={p}
            kind="secondary"
            leading={<ProviderLogo provider={p} />}
            busy={pending === p}
            label={pending === p ? t('auth.oauth.waiting') : NAME[p]}
            accessibilityLabel={pending === p ? undefined : t(`auth.oauth.${p}`)}
            disabled={pending !== null}
            onPress={() => void signIn(p)}
            style={styles.btn}
          />
        ))}
      </View>
      {error && <Text accessibilityRole="alert" style={styles.error}>{t(`auth.oauth.errors.${error}`)}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  divider: { color: colors.text2, fontSize: 13, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1 },
  error: { color: colors.redHi, fontSize: 14, textAlign: 'center' },
});
