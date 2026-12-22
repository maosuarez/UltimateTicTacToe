import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { MAX_CONTENT } from '../../theme/layout';
import { Icon, type IconName } from './Icon';
import type { Screen } from '../../types/navigation.types';

interface Tab { screen: Screen; labelKey: string; icon: IconName; match: Screen[] }

const TABS: Tab[] = [
  { screen: 'home', labelKey: 'tabs.play', icon: 'gamepad', match: ['home', 'local', 'ai', 'online'] },
  { screen: 'ranking', labelKey: 'tabs.ranking', icon: 'trophy', match: ['ranking'] },
  { screen: 'friends', labelKey: 'tabs.friends', icon: 'users', match: ['friends'] },
  { screen: 'history', labelKey: 'tabs.history', icon: 'history', match: ['history'] },
  { screen: 'profile', labelKey: 'tabs.profile', icon: 'user', match: ['profile', 'achievements', 'settings', 'account'] },
];

interface TabBarProps {
  current: Screen;
  onNavigate: (screen: Screen) => void;
}

export const TabBar: FC<TabBarProps> = ({ current, onNavigate }) => {
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  return (
    <View testID="tabbar" style={[styles.bar, { paddingBottom: 6 + bottom }]}>
      <View testID="tabbar-tabs" style={styles.inner}>
      {TABS.map((tab) => {
        const active = tab.match.includes(current);
        return (
          <Pressable key={tab.screen} style={styles.tab} onPress={() => onNavigate(tab.screen)} accessibilityRole="tab" accessibilityLabel={t(tab.labelKey)} accessibilityState={{ selected: active }}>
            <Icon name={tab.icon} size={22} color={active ? colors.blueHi : colors.text3} />
            <Text style={[styles.label, active && styles.active]} numberOfLines={1}>{t(tab.labelKey)}</Text>
          </Pressable>
        );
      })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // The bar's background spans the screen; its tabs stay in the content column.
  bar: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  inner: { flexDirection: 'row', width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  tab: { ...touchBox, flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 },
  label: { color: colors.text3, fontSize: 11, fontWeight: '600' },
  active: { color: colors.blueHi },
});
