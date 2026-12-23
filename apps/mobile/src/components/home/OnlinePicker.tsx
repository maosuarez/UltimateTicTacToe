import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { OnlineChoice } from '../../stores/homeStore';
import { Icon } from '../ui/Icon';
import { OptionCards } from './OptionCards';

interface Props {
  value: OnlineChoice;
  onChange: (choice: OnlineChoice) => void;
  rows: boolean;
}

/** Minutes each player has in the matches that start at once. */
export const QUICK_MINUTES = { blitz: 5, rapid: 10 } as const;

/** The two most common times, or a match set up by hand. */
export const OnlinePicker: FC<Props> = ({ value, onChange, rows }) => {
  const { t } = useTranslation();
  const minutes = (n: number) => (
    <View style={styles.time}>
      <Text style={styles.number} maxFontSizeMultiplier={1.3}>{n}</Text>
      <Text style={styles.unit} maxFontSizeMultiplier={1.3}>{t('home.online.minutes')}</Text>
    </View>
  );
  return (
    <OptionCards
      label={t('home.online.choose')}
      value={value}
      onChange={onChange}
      rows={rows}
      options={[
        { value: 'blitz', lead: minutes(QUICK_MINUTES.blitz), title: t('home.online.blitz'), body: t('home.online.blitzBody') },
        { value: 'rapid', lead: minutes(QUICK_MINUTES.rapid), title: t('home.online.rapid'), body: t('home.online.rapidBody') },
        { value: 'custom', lead: <Icon name="sliders" size={rows ? 30 : 26} color={colors.text2} />, title: t('home.online.custom'), body: t('home.online.customBody') },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  time: { alignItems: 'center' },
  number: { color: colors.text, fontSize: 26, lineHeight: 29, fontWeight: '700' },
  unit: { color: colors.text2, fontSize: 12, lineHeight: 14 },
});
