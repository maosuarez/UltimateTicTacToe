import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';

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
    <Pressable
      style={[styles.btn, retrying && styles.off]}
      onPress={onRetry}
      disabled={retrying}
      accessibilityRole="button"
      accessibilityState={{ disabled: retrying, busy: retrying }}
    >
      <Text style={styles.btnText}>{retrying ? t('common.retrying') : t('common.retry')}</Text>
    </Pressable>
  </View>
  );
};

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 10, padding: 32 },
  compact: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md },
  text: { color: colors.redHi, fontSize: 13, textAlign: 'center', flexShrink: 1 },
  btn: { ...touchBox, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: 16, alignItems: 'center' },
  btnText: { color: colors.text, fontWeight: '600' },
  off: { opacity: 0.5 },
});
