import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { usePrefsStore } from '../../stores/prefsStore';
import { MARK_COLORS } from '../../theme/markColors';
import { Mark } from '../game/Mark';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';

/** The color of each mark; it applies at once to every board. */
export const MarkColorsSheet: FC<{ visible: boolean; onClose: () => void }> = ({ visible, onClose }) => {
  const { t } = useTranslation();
  const { colorX, colorO, setPref } = usePrefsStore();
  return (
    <Sheet visible={visible} title={t('settings.colors.title')} onClose={onClose}>
      {(['X', 'O'] as const).map((side) => {
        const chosen = side === 'X' ? colorX : colorO;
        return (
          <View key={side} style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('settings.colors.of', { side })}>
            <View style={styles.mark}><Mark player={side} size={34} /></View>
            {Object.entries(MARK_COLORS[side]).map(([name, color]) => (
              <Pressable
                key={name}
                style={[styles.option, chosen === color && styles.chosen]}
                onPress={() => setPref(side === 'X' ? 'colorX' : 'colorO', color)}
                accessibilityRole="radio"
                accessibilityLabel={t(`settings.colors.names.${name}`)}
                accessibilityState={{ checked: chosen === color }}
              >
                <View style={[styles.swatch, { backgroundColor: color }]}>{chosen === color ? <Icon name="check" size={18} color="#fff" /> : null}</View>
              </Pressable>
            ))}
          </View>
        );
      })}
      <Text style={styles.hint}>{t('settings.colors.hint')}</Text>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg },
  mark: { width: 44, alignItems: 'center' },
  option: { minWidth: 50, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 25, borderWidth: 2, borderColor: 'transparent' },
  chosen: { borderColor: colors.text },
  swatch: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  hint: { color: colors.text2, fontSize: 13, lineHeight: 18 },
});
