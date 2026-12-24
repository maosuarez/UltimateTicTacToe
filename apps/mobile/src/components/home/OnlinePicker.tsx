import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import { TIME_PRESETS, formatTimeControl } from '@ultimate-tricki/game-core';
import { colors } from '@ultimate-tricki/ui';
import type { OnlineChoice } from '../../stores/homeStore';
import { Icon } from '../ui/Icon';
import { OptionCards } from './OptionCards';

interface Props {
  value: OnlineChoice;
  onChange: (choice: OnlineChoice) => void;
  /** Opens the screen where the match is set up by hand. */
  onCustom: () => void;
  rows: boolean;
}

/** The two most common times, and the way to a match set up by hand. */
export const OnlinePicker: FC<Props> = ({ value, onChange, onCustom, rows }) => {
  const { t } = useTranslation();
  const time = (choice: OnlineChoice) => <Text style={styles.time} maxFontSizeMultiplier={1.2} numberOfLines={1}>{formatTimeControl(TIME_PRESETS[choice])}</Text>;
  return (
    <OptionCards
      label={t('home.online.choose')}
      value={value}
      onChange={onChange}
      rows={rows}
      options={[
        { value: 'blitz', lead: time('blitz'), title: t('home.online.blitz'), body: t('online.time.blitzHint') },
        { value: 'rapid', lead: time('rapid'), title: t('home.online.rapid'), body: t('online.time.rapidHint') },
      ]}
      link={{ lead: <Icon name="sliders" size={rows ? 30 : 26} color={colors.text2} />, title: t('home.online.custom'), body: t('home.online.customBody'), onPress: onCustom }}
    />
  );
};

const styles = StyleSheet.create({
  time: { color: colors.text, fontSize: 19, lineHeight: 26, fontWeight: '700', textAlign: 'center' },
});
