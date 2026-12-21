import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { FormScreen } from '../ui/FormScreen';
import { BackLink } from '../ui/BackLink';
import { SwitchRow } from '../ui/SwitchRow';
import { TimeControlPicker, TIME_CONTROLS, type TimeControlOption } from './TimeControlPicker';
import { PublicRooms } from './PublicRooms';
import { onlineStyles as s } from './styles';

interface Props {
  defaultName: string;
  onCreate: (name: string, isPublic: boolean, tc: TimeControlOption, rated: boolean) => void;
  onJoin: (code: string, name: string) => void;
  onBack: () => void;
  onPlayLocal?: () => void;
}

const menuContent = { padding: 16, gap: 14, paddingBottom: 24 };

export const OnlineMenu: FC<Props> = ({ defaultName, onCreate, onJoin, onBack, onPlayLocal }) => {
  const { t } = useTranslation();
  const [name, setName] = useState(defaultName);
  const [code, setCode] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  // Private rooms only; public ones are always rated.
  const [rated, setRated] = useState(false);
  const [tc, setTc] = useState<TimeControlOption>(TIME_CONTROLS[0]);
  const finalName = name.trim() || 'Player';

  return (
    <FormScreen contentStyle={menuContent}>
      <Text style={s.h1}>{t('online.title')}</Text>
      <View style={s.card}>
        <Text style={s.label}>{t('online.yourName')}</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholderTextColor={colors.text3} accessibilityLabel={t('online.yourName')} />
        <TimeControlPicker value={tc.key} onChange={setTc} />
        <SwitchRow value={isPublic} onChange={setIsPublic} label={t('online.publicRoom')}>
          <Text style={s.body}>{t('online.publicRoom')}</Text>
        </SwitchRow>
        {isPublic ? (
          <Text style={s.caption}>{t('online.publicAlwaysRated')}</Text>
        ) : (
          <SwitchRow value={rated} onChange={setRated} label={t('online.ratedMatch')}>
            <Text style={s.body}>{t('online.ratedMatch')}</Text>
            <Text style={s.caption}>{rated ? t('online.ratedOn') : t('online.ratedOff')}</Text>
          </SwitchRow>
        )}
        <Pressable style={s.btn} onPress={() => onCreate(finalName, isPublic, tc, rated)} accessibilityRole="button">
          <Text style={s.btnText}>{t('online.create')}</Text>
        </Pressable>
      </View>

      <View style={s.card}>
        <Text style={s.h2}>{t('online.joinWithCode')}</Text>
        <View style={s.row}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            placeholder={t('online.codePlaceholder')}
            placeholderTextColor={colors.text3}
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            autoCapitalize="characters"
            accessibilityLabel={t('online.roomCode')}
          />
          <Pressable style={[s.btnSecondary, !code.trim() && s.disabled]} disabled={!code.trim()} onPress={() => onJoin(code.trim(), finalName)} accessibilityRole="button">
            <Text style={s.btnSecondaryText}>{t('online.join')}</Text>
          </Pressable>
        </View>
      </View>

      <PublicRooms onJoin={(c) => onJoin(c, finalName)} onCreatePublic={() => onCreate(finalName, true, tc, false)} onPlayLocal={onPlayLocal} />

      <BackLink label={t('common.home')} onPress={onBack} />
    </FormScreen>
  );
};
