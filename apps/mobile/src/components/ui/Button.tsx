import type { FC, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from './Icon';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  /** `primary` is the one main action of a screen; `quiet` is a text-only way out. */
  kind?: 'primary' | 'secondary' | 'quiet';
  icon?: IconName;
  /** Drawn in place of an icon, e.g. a brand mark with its own colors. */
  leading?: ReactNode;
  /** Repeated in a list: quieter than the content next to it. */
  muted?: boolean;
  disabled?: boolean;
  /** Work is running: the button waits and says so. */
  busy?: boolean;
  role?: 'button' | 'link';
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export const Button: FC<ButtonProps> = ({ label, onPress, kind = 'primary', icon, leading, muted = false, disabled = false, busy = false, role = 'button', accessibilityLabel, accessibilityHint, style }) => {
  const off = disabled || busy;
  const color = muted ? colors.text2 : kind === 'primary' ? '#fff' : kind === 'quiet' ? colors.blueHi : colors.text;
  return (
    <Pressable
      style={({ pressed }) => [styles.base, styles[kind], pressed && (kind === 'primary' ? styles.dim : styles.lit), off && styles.off, style]}
      onPress={onPress}
      disabled={off}
      accessibilityRole={role}
      accessibilityState={{ disabled: off, busy }}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
    >
      {busy ? <ActivityIndicator size="small" color={color} /> : icon ? <Icon name={icon} size={18} color={color} /> : leading}
      <Text style={[styles.text, kind === 'primary' && styles.big, { color }]}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: { ...touchBox, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radii.lg, borderWidth: 1, borderColor: 'transparent' },
  primary: { minHeight: 56, backgroundColor: colors.blueFill },
  secondary: { backgroundColor: colors.card, borderColor: colors.borderHi },
  quiet: { paddingHorizontal: 8 },
  dim: { opacity: 0.85 },
  lit: { backgroundColor: colors.cardHi },
  off: { opacity: 0.5 },
  text: { fontSize: 15, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  big: { fontSize: 18 },
});
