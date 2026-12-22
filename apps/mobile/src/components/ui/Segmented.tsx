import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from './Icon';

interface Props<T extends string> {
  options: ReadonlyArray<{ value: T; label: string; icon?: IconName }>;
  value: T;
  onChange: (value: T) => void;
  /** Spoken name of the group. */
  label: string;
  /** `tab` when it changes what the screen shows, `radio` when it sets a value. */
  role?: 'radio' | 'tab';
}

/** A few choices side by side, one of them on: the same control on every screen. */
export function Segmented<T extends string>({ options, value, onChange, label, role = 'radio' }: Props<T>) {
  return (
    <View style={styles.bar} accessibilityRole={role === 'tab' ? 'tablist' : 'radiogroup'} accessibilityLabel={label}>
      {options.map((o) => {
        const chosen = o.value === value;
        return (
          <Pressable
            key={o.value}
            style={({ pressed }) => [styles.option, (chosen || pressed) && styles.chosen]}
            onPress={() => onChange(o.value)}
            accessibilityRole={role}
            accessibilityState={role === 'tab' ? { selected: chosen } : { checked: chosen }}
          >
            {o.icon ? <Icon name={o.icon} size={18} color={chosen ? colors.blueHi : colors.text2} /> : null}
            <Text style={[styles.text, chosen && { color: colors.text }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 4, padding: 4, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg },
  option: { ...touchBox, flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 1, borderRadius: radii.md },
  chosen: { backgroundColor: colors.cardHi },
  text: { color: colors.text2, fontSize: 14, fontWeight: '600', flexShrink: 1 },
});
