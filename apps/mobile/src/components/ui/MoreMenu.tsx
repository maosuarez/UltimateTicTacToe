// The sections that do not fit in the tab bar, in a label that grows out of its More button.
// A Modal, so Android Back and a tap outside close it and screen readers stay inside.
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import type { Screen } from '../../types/navigation.types';
import { MAX_CONTENT } from '../../theme/layout';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from './Icon';
import { Reveal } from './Reveal';

export interface MenuItem { screen: Screen; labelKey: string; icon: IconName; match: Screen[] }

interface Props {
  items: MenuItem[];
  current: Screen;
  /** Height of the tab bar: the label sits just above it. */
  bottom: number;
  onSelect: (screen: Screen) => void;
  onClose: () => void;
}

export const MoreMenu: FC<Props> = ({ items, current, bottom, onSelect, onClose }) => {
  const { t } = useTranslation();
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} accessible={false} testID="more-backdrop" />
      <View style={[styles.column, { bottom: bottom + 6 }]} pointerEvents="box-none">
        <Reveal kind="grow" style={styles.label}>
          <View style={styles.card} accessibilityRole="menu" accessibilityLabel={t('tabs.more')} accessibilityViewIsModal>
            {items.map((item) => {
              const active = item.match.includes(current);
              return (
                <Pressable
                  key={item.screen}
                  style={({ pressed }) => [styles.item, active && styles.active, pressed && styles.pressed]}
                  onPress={() => onSelect(item.screen)}
                  accessibilityRole="menuitem"
                  accessibilityLabel={t(item.labelKey)}
                  accessibilityState={{ selected: active }}
                >
                  <Icon name={item.icon} size={20} color={active ? colors.blueHi : colors.text2} />
                  <Text style={[styles.text, active && { color: colors.blueHi }]}>{t(item.labelKey)}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.tail}><View style={styles.point} /></View>
        </Reveal>
      </View>
    </Modal>
  );
};

const POINT = 14;

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.5)' },
  // Same column as the tabs, so the point lands on the last of the three on tablets too.
  column: { position: 'absolute', left: 0, right: 0, width: '100%', maxWidth: MAX_CONTENT, marginHorizontal: 'auto' },
  label: { width: '100%', alignItems: 'flex-end', transformOrigin: '83% 100%' },
  card: { minWidth: 208, marginRight: 12, padding: 6, gap: 2, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderHi, borderRadius: radii.lg },
  item: { ...touchBox, justifyContent: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: radii.md },
  active: { backgroundColor: colors.blueDim },
  pressed: { backgroundColor: colors.cardHi },
  text: { color: colors.text, fontSize: 16, fontWeight: '500' },
  tail: { width: `${100 / 3}%`, height: POINT / 2, alignItems: 'center', overflow: 'visible' },
  point: { width: POINT, height: POINT, marginTop: -POINT / 2 - 1, backgroundColor: colors.card, borderRightWidth: 1, borderBottomWidth: 1, borderColor: colors.borderHi, transform: [{ rotate: '45deg' }] },
});
