import { Children, type FC, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from './Icon';

/** Rows that belong together, in one card with a line between them. */
export const ListGroup: FC<{ title?: string; children: ReactNode }> = ({ title, children }) => (
  <View style={styles.section}>
    {title ? <Text style={styles.title} accessibilityRole="header">{title}</Text> : null}
    <View style={styles.card}>
      {Children.toArray(children).map((row, i) => <View key={i} style={i > 0 && styles.line}>{row}</View>)}
    </View>
  </View>
);

interface RowProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** Opens another screen: an arrow says so. */
  opens?: boolean;
  /** Ends or erases something. */
  danger?: boolean;
  disabled?: boolean;
}

export const ListRow: FC<RowProps> = ({ icon, label, onPress, opens = false, danger = false, disabled = false }) => (
  <Pressable
    style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.off]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
  >
    <Icon name={icon} color={danger ? colors.redHi : colors.blueHi} />
    <Text style={[styles.label, danger && { color: colors.redHi }]}>{label}</Text>
    {opens ? <Icon name="chev-r" color={colors.text3} /> : null}
  </Pressable>
);

const styles = StyleSheet.create({
  section: { gap: 8 },
  title: { color: colors.text2, fontSize: 13, fontWeight: '600' },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, overflow: 'hidden' },
  line: { borderTopWidth: 1, borderTopColor: colors.border },
  row: { ...touchBox, minHeight: 52, justifyContent: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  pressed: { backgroundColor: colors.cardHi },
  off: { opacity: 0.5 },
  label: { flex: 1, color: colors.text, fontSize: 16 },
});
