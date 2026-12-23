import { Children, type FC, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from './Icon';
import { SwitchRow } from './SwitchRow';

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
  icon?: IconName;
  /** Drawn in place of the icon, e.g. a brand mark with its own colors. */
  leading?: ReactNode;
  label: string;
  /** Spoken in place of the label when that alone does not say what the row does. */
  accessibilityLabel?: string;
  onPress: () => void;
  /** Opens another screen: an arrow says so. */
  opens?: boolean;
  /** Ends or erases something. */
  danger?: boolean;
  disabled?: boolean;
  /** On the right: what is chosen now. */
  value?: ReactNode;
}

export const ListRow: FC<RowProps> = ({ icon, leading, label, accessibilityLabel = label, onPress, opens = false, danger = false, disabled = false, value }) => (
  <Pressable
    style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.off]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ disabled }}
  >
    {leading ?? (icon ? <Icon name={icon} color={danger ? colors.redHi : colors.blueHi} /> : null)}
    <Text style={[styles.label, danger && { color: colors.redHi }]}>{label}</Text>
    {typeof value === 'string' ? <Text style={styles.value}>{value}</Text> : value}
    {opens ? <Icon name="chev-r" color={colors.text3} /> : null}
  </Pressable>
);

interface SwitchProps {
  icon: IconName;
  label: string;
  hint?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

/** A row that is on or off. */
export const ListSwitch: FC<SwitchProps> = ({ icon, label, hint, on, onChange }) => (
  <View style={styles.switch}>
    <Icon name={icon} color={colors.blueHi} />
    <View style={styles.grow}>
      <SwitchRow value={on} onChange={onChange} label={label}>
        <Text style={styles.name}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </SwitchRow>
    </View>
  </View>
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
  value: { color: colors.text2, fontSize: 14, fontWeight: '600' },
  switch: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 2 },
  grow: { flex: 1 },
  name: { color: colors.text, fontSize: 16 },
  hint: { color: colors.text2, fontSize: 13, lineHeight: 18 },
});
