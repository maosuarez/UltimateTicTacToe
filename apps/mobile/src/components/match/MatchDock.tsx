import type { FC } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from '../ui/Icon';

export interface DockItem {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

/** The actions of a match, in one bar by the thumb. */
export const MatchDock: FC<{ items: DockItem[]; height: number }> = ({ items, height }) => (
  <View style={[styles.dock, { height }]}>
    {items.map(({ icon, label, onPress, disabled = false }) => (
      <Pressable key={label} style={({ pressed }) => [styles.item, pressed && styles.pressed, disabled && styles.off]} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }}>
        <Icon name={icon} size={22} color={colors.text} />
        <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={1.2}>{label}</Text>
      </Pressable>
    ))}
  </View>
);

const styles = StyleSheet.create({
  dock: { width: '100%', flexDirection: 'row', backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: 20, overflow: 'hidden' },
  item: { ...touchBox, flex: 1, alignItems: 'center', gap: 3 },
  pressed: { backgroundColor: colors.cardHi },
  off: { opacity: 0.4 },
  label: { color: colors.text, fontSize: 13, fontWeight: '600' },
});
