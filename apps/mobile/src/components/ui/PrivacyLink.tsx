import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';

const webAppUrl = (process.env.EXPO_PUBLIC_WEB_APP_URL ?? '').trim().replace(/\/+$/, '');

/** Opens the privacy policy of the web app; nothing to show when its address is not configured. */
export const PrivacyLink: FC = () => {
  const { t } = useTranslation();
  if (!webAppUrl) return null;
  return (
    <Pressable style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(`${webAppUrl}/privacy`).catch(() => {})}>
      <Text style={styles.text}>{t('legal.privacy')}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  link: { ...touchBox, alignItems: 'center', marginTop: 10 },
  text: { color: colors.text2, fontSize: 13, textDecorationLine: 'underline' },
});
