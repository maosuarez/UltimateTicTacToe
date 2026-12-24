// Two ways into an online match: a room of one's own, or somebody else's, with its
// code or from the list of public ones. Each has its main button always in sight.
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TimeControl } from '@ultimate-tricki/types';
import { GUTTER } from '../../theme/layout';
import { Button } from '../ui/Button';
import { FormScreen } from '../ui/FormScreen';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Segmented } from '../ui/Segmented';
import { CreateRoom, type RoomSettings } from './CreateRoom';
import { JoinWithCode } from './JoinWithCode';
import { PublicRooms } from './PublicRooms';
import { onlineStyles as s } from './styles';
import { DEFAULT_TIME, timeControlOf } from './TimeControlPicker';

interface Props {
  onCreate: (isPublic: boolean, timeControl: TimeControl, rated: boolean) => void;
  onJoin: (code: string) => void;
  onBack: () => void;
}

type Way = 'create' | 'join';
const WAYS: Way[] = ['create', 'join'];

/** Height of the title and the tabs. */
const HEADER = 136;
/** Part of the rest that the code takes; the public rooms get what is left. */
const CODE_SHARE = 0.4;
/** Height from which the picture of an empty list fits with its button. */
const PICTURE = 670;

export const OnlineMenu: FC<Props> = ({ onCreate, onJoin, onBack }) => {
  const { t } = useTranslation();
  const { height } = useSafeAreaFrame();
  const { top, bottom } = useSafeAreaInsets();
  const [way, setWay] = useState<Way>('create');
  const [chars, setChars] = useState('');
  const [room, setRoom] = useState<RoomSettings>({ time: DEFAULT_TIME, isPublic: false, rated: false });
  const time = timeControlOf(room.time);

  return (
    <FormScreen
      contentStyle={s.content}
      footer={way === 'create' ? <Button label={t('online.create')} onPress={() => onCreate(room.isPublic, time, room.rated)} /> : null}
      header={
        <>
          <ScreenHeader title={t('online.title')} onBack={onBack} backLabel={t('local.backHome')} />
          <View style={{ paddingHorizontal: GUTTER, paddingBottom: 14 }}>
            <Segmented role="tab" label={t('online.ways.label')} value={way} onChange={setWay} options={WAYS.map((value) => ({ value, label: t(`online.ways.${value}`) }))} />
          </View>
          {way === 'join' ? <JoinWithCode chars={chars} onChange={setChars} onJoin={onJoin} minHeight={(height - top - bottom - HEADER) * CODE_SHARE} /> : null}
        </>
      }
    >
      {way === 'create' ? <CreateRoom value={room} onChange={setRoom} /> : (
        <>
          <Text style={[s.h2, { paddingTop: 14 }]} accessibilityRole="header">{t('online.publicGames')}</Text>
          <PublicRooms onJoin={onJoin} onCreatePublic={() => onCreate(true, time, false)} picture={height - top - bottom >= PICTURE} />
        </>
      )}
    </FormScreen>
  );
};
