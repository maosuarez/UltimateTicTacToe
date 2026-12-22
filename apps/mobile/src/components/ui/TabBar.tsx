// Three actions, no more: Play, Ranking and a More button that opens the other sections.
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { MAX_CONTENT } from '../../theme/layout';
import { Icon, type IconName } from './Icon';
import { MoreMenu, type MenuItem } from './MoreMenu';
import type { Screen } from '../../types/navigation.types';

const TABS: MenuItem[] = [
  { screen: 'home', labelKey: 'tabs.play', icon: 'gamepad', match: ['home', 'local', 'ai', 'online'] },
  { screen: 'ranking', labelKey: 'tabs.ranking', icon: 'trophy', match: ['ranking'] },
];

const MORE: MenuItem[] = [
  { screen: 'friends', labelKey: 'tabs.friends', icon: 'users', match: ['friends'] },
  { screen: 'history', labelKey: 'tabs.history', icon: 'history', match: ['history'] },
  { screen: 'profile', labelKey: 'tabs.profile', icon: 'user', match: ['profile', 'achievements', 'account'] },
  { screen: 'settings', labelKey: 'settings.title', icon: 'settings', match: ['settings'] },
];

interface TabBarProps {
  current: Screen;
  onNavigate: (screen: Screen) => void;
}

const TabFace: FC<{ icon: IconName; label: string; active: boolean }> = ({ icon, label, active }) => (
  <>
    <View style={[styles.pill, active && styles.pillOn]}><Icon name={icon} size={22} color={active ? colors.blueHi : colors.text2} /></View>
    <Text style={[styles.label, active && styles.active]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{label}</Text>
  </>
);

export const TabBar: FC<TabBarProps> = ({ current, onNavigate }) => {
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(0);
  const inMore = MORE.some((item) => item.match.includes(current));
  const choose = (screen: Screen): void => {
    setOpen(false);
    onNavigate(screen);
  };
  return (
    <View testID="tabbar" style={[styles.bar, { paddingBottom: 6 + bottom }]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <View testID="tabbar-tabs" style={styles.inner}>
        {TABS.map((tab) => {
          const active = tab.match.includes(current);
          return (
            <Pressable key={tab.screen} style={({ pressed }) => [styles.tab, pressed && styles.pressed]} onPress={() => onNavigate(tab.screen)} accessibilityRole="tab" accessibilityLabel={t(tab.labelKey)} accessibilityState={{ selected: active }}>
              <TabFace icon={tab.icon} label={t(tab.labelKey)} active={active} />
            </Pressable>
          );
        })}
        <Pressable style={({ pressed }) => [styles.tab, pressed && styles.pressed]} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t('tabs.more')} accessibilityState={{ expanded: open, selected: inMore }}>
          <TabFace icon="menu" label={t('tabs.more')} active={inMore || open} />
        </Pressable>
      </View>
      {open ? <MoreMenu items={MORE} current={current} bottom={height} onSelect={choose} onClose={() => setOpen(false)} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  // The bar's background spans the screen; its tabs stay in the content column.
  bar: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  inner: { flexDirection: 'row', width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  tab: { ...touchBox, flex: 1, alignItems: 'center', paddingTop: 6, gap: 2 },
  pressed: { opacity: 0.7 },
  pill: { width: 56, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: colors.blueDim },
  label: { color: colors.text2, fontSize: 12, fontWeight: '600' },
  active: { color: colors.blueHi },
});
