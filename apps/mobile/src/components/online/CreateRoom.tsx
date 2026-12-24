import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { Segmented } from '../ui/Segmented';
import { SwitchRow } from '../ui/SwitchRow';
import { onlineStyles as s } from './styles';
import { TimeControlPicker, type TimeChoice } from './TimeControlPicker';

export interface RoomSettings {
  time: TimeChoice;
  isPublic: boolean;
  /** Private rooms only; public ones are always rated. */
  rated: boolean;
}

interface Props {
  value: RoomSettings;
  onChange: (value: RoomSettings) => void;
}

/** The settings of a new room: its time, who can join and whether it is rated. */
export const CreateRoom: FC<Props> = ({ value, onChange }) => {
  const { t } = useTranslation();
  const { time, isPublic, rated } = value;
  return (
    <View style={styles.form}>
      <View style={styles.section}>
        <Text style={s.label}>{t('online.timeControl')}</Text>
        <TimeControlPicker value={time} onChange={(next) => onChange({ ...value, time: next })} />
      </View>
      <View style={styles.section}>
        <Text style={s.label}>{t('online.access.label')}</Text>
        <Segmented
          label={t('online.access.label')}
          value={isPublic ? 'public' : 'private'}
          onChange={(next) => onChange({ ...value, isPublic: next === 'public' })}
          options={[
            { value: 'private', icon: 'lock', label: t('online.access.private') },
            { value: 'public', icon: 'globe', label: t('online.access.public') },
          ]}
        />
        <Text style={s.caption}>{t(isPublic ? 'online.access.publicBody' : 'online.access.privateBody')}</Text>
      </View>
      {isPublic ? null : (
        <View style={[s.card, styles.rated]}>
          <SwitchRow value={rated} onChange={(next) => onChange({ ...value, rated: next })} label={t('online.ratedMatch')}>
            <Text style={s.body}>{t('online.ratedMatch')}</Text>
            <Text style={s.caption}>{t(rated ? 'online.ratedOn' : 'online.ratedOff')}</Text>
          </SwitchRow>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  form: { gap: 12 },
  section: { gap: 6 },
  rated: { paddingVertical: 6 },
});
