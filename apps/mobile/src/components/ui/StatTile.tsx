import type { FC } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';

interface StatTileProps {
  label: string;
  value: string | number;
  accent?: string;
}

export const StatTile: FC<StatTileProps> = ({ label, value, accent = colors.text }) => (
  <View style={styles.tile}>
    <Text style={[styles.value, { color: accent }]}>{value}</Text>
    <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  tile: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, paddingVertical: 12, paddingHorizontal: 4, alignItems: 'center' },
  value: { fontSize: 22, fontWeight: '700' },
  label: { color: colors.text3, fontSize: 10, textTransform: 'uppercase', marginTop: 2 },
});
