// One way into an online match at a time (create, join with a code, public rooms),
// each with its own main button, so nothing has to be looked for by scrolling.
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text } from 'react-native';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { FormScreen } from '../ui/FormScreen';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Segmented } from '../ui/Segmented';
import { SwitchRow } from '../ui/SwitchRow';
import { TimeControlPicker, TIME_CONTROLS, type TimeControlOption } from './TimeControlPicker';
import { PublicRooms } from './PublicRooms';
import { GUTTER } from '../../theme/layout';
import { onlineStyles as s } from './styles';

interface Props {
  defaultName: string;
  onCreate: (name: string, isPublic: boolean, tc: TimeControlOption, rated: boolean) => void;
  onJoin: (code: string, name: string) => void;
  onBack: () => void;
  onPlayLocal?: () => void;
}

type Way = 'create' | 'join' | 'rooms';
const WAYS: Way[] = ['create', 'join', 'rooms'];

export const OnlineMenu: FC<Props> = ({ defaultName, onCreate, onJoin, onBack, onPlayLocal }) => {
  const { t } = useTranslation();
  const [way, setWay] = useState<Way>('create');
  const [name, setName] = useState(defaultName);
  const [code, setCode] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  // Private rooms only; public ones are always rated.
  const [rated, setRated] = useState(false);
  const [tc, setTc] = useState<TimeControlOption>(TIME_CONTROLS[0]);
  const finalName = name.trim() || 'Player';
  const join = (): void => { if (code.trim()) onJoin(code.trim(), finalName); };

  const footer = way === 'create'
    ? <Button label={t('online.create')} onPress={() => onCreate(finalName, isPublic, tc, rated)} />
    : way === 'join' ? <Button label={t('online.join')} disabled={!code.trim()} onPress={join} /> : null;

  return (
    <FormScreen
      contentStyle={s.content}
      footer={footer}
      header={
        <>
          <ScreenHeader title={t('online.title')} onBack={onBack} backLabel={t('local.backHome')} />
          <View style={{ paddingHorizontal: GUTTER, paddingBottom: 14 }}>
            <Segmented role="tab" label={t('online.ways.label')} value={way} onChange={setWay} options={WAYS.map((value) => ({ value, label: t(`online.ways.${value}`) }))} />
          </View>
        </>
      }
    >
      {way === 'rooms' ? (
        <PublicRooms onJoin={(c) => onJoin(c, finalName)} onCreatePublic={() => onCreate(finalName, true, tc, false)} onPlayLocal={onPlayLocal} />
      ) : (
        <View style={{ gap: 14 }}>
          <Field label={t('online.yourName')} value={name} onChangeText={setName} autoCorrect={false} />
          {way === 'join' ? (
            <Field label={t('online.roomCode')} placeholder={t('online.codePlaceholder')} value={code} onChangeText={(typed) => setCode(typed.toUpperCase())} onSubmitEditing={join} autoCapitalize="characters" autoCorrect={false} />
          ) : (
            <>
              <TimeControlPicker value={tc.key} onChange={setTc} />
              <View style={[s.card, { paddingVertical: 6, gap: 4 }]}>
                <SwitchRow value={isPublic} onChange={setIsPublic} label={t('online.publicRoom')}>
                  <Text style={s.body}>{t('online.publicRoom')}</Text>
                  {isPublic ? <Text style={s.caption}>{t('online.publicAlwaysRated')}</Text> : null}
                </SwitchRow>
                {isPublic ? null : (
                  <SwitchRow value={rated} onChange={setRated} label={t('online.ratedMatch')}>
                    <Text style={s.body}>{t('online.ratedMatch')}</Text>
                    <Text style={s.caption}>{rated ? t('online.ratedOn') : t('online.ratedOff')}</Text>
                  </SwitchRow>
                )}
              </View>
            </>
          )}
        </View>
      )}
    </FormScreen>
  );
};
