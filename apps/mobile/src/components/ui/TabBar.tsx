import type { FC } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import type { Screen } from '../../types/navigation.types';

interface Tab { screen: Screen; label: string; glyph: string; match: Screen[] }

const TABS: Tab[] = [
  { screen: 'home', label: 'Play', glyph: '▦', match: ['home', 'local', 'online'] },
  { screen: 'ranking', label: 'Ranking', glyph: '▲', match: ['ranking'] },
  { screen: 'friends', label: 'Friends', glyph: '☺', match: ['friends'] },
  { screen: 'history', label: 'History', glyph: '↺', match: ['history'] },
  { screen: 'profile', label: 'Profile', glyph: '●', match: ['profile', 'achievements', 'settings', 'account'] },
];

interface TabBarProps {
  current: Screen;
  onNavigate: (screen: Screen) => void;
}

export const TabBar: FC<TabBarProps> = ({ current, onNavigate }) => {
  const { bottom } = useSafeAreaInsets();
  return (
    <View testID="tabbar" style={[styles.bar, { paddingBottom: 6 + bottom }]}>
      {TABS.map((t) => {
        const active = t.match.includes(current);
        return (
          <Pressable key={t.screen} style={styles.tab} onPress={() => onNavigate(t.screen)} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: active }}>
            <Text style={[styles.glyph, active && styles.active]}>{t.glyph}</Text>
            <Text style={[styles.label, active && styles.active]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  tab: { ...touchBox, flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 },
  glyph: { color: colors.text3, fontSize: 18, height: 22, lineHeight: 22 },
  label: { color: colors.text3, fontSize: 11, fontWeight: '600' },
  active: { color: colors.blueHi },
});
