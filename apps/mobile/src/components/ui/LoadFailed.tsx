import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { Button } from './Button';

interface Props {
  message: string;
  onRetry: () => void;
  /** A request is running: Retry is disabled so it cannot be fired twice. */
  retrying?: boolean;
  /** A notice above content that is still shown, instead of a whole-screen state. */
  compact?: boolean;
}

/** Readable failure with a Retry that refetches; never raw error text. */
export const LoadFailed: FC<Props> = ({ message, onRetry, retrying = false, compact = false }) => {
  const { t } = useTranslation();
  return (
  <View style={[styles.box, compact && styles.compact]}>
    <Text style={styles.text} accessibilityRole="alert">{message}</Text>
    <Button kind="secondary" label={retrying ? t('common.retrying') : t('common.retry')} onPress={onRetry} busy={retrying} />
  </View>
  );
};

const styles = StyleSheet.create({
  box: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  compact: { flexGrow: 0, flexDirection: 'row', gap: 10, padding: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md },
  text: { color: colors.redHi, fontSize: 14, lineHeight: 20, textAlign: 'center', flexShrink: 1 },
});
