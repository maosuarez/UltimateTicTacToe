import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text } from 'react-native';
import { UNLIMITED, timed } from '@ultimate-tricki/game-core';
import type { TimeControl } from '@ultimate-tricki/types';
import { Segmented } from '../ui/Segmented';
import { onlineStyles as s } from './styles';

export interface TimeControlOption {
  key: string;
  /** i18n key of its name. */
  label: string;
  timeControl: TimeControl;
}

export const TIME_CONTROLS: TimeControlOption[] = [
  { key: 'blitz', label: 'online.blitz', timeControl: timed(300) },
  { key: 'rapid', label: 'online.rapid', timeControl: timed(600) },
  { key: 'none', label: 'online.none', timeControl: UNLIMITED },
];

interface Props {
  value: string;
  onChange: (option: TimeControlOption) => void;
}

export const TimeControlPicker: FC<Props> = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{t('online.timeControl')}</Text>
      <Segmented
        label={t('online.timeControl')}
        value={value}
        onChange={(key) => onChange(TIME_CONTROLS.find((o) => o.key === key)!)}
        options={TIME_CONTROLS.map((o) => ({ value: o.key, label: t(o.label) }))}
      />
    </View>
  );
};
