import { useState, type FC } from 'react';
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
  const [name, setName] = useState(defaultName);
  const [code, setCode] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  // Private rooms only; public ones are always rated.
  const [rated, setRated] = useState(false);
  const [tc, setTc] = useState<TimeControlOption>(TIME_CONTROLS[0]);
  const finalName = name.trim() || 'Player';

  return (
    <FormScreen contentStyle={menuContent}>
      <Text style={s.h1}>Online Multiplayer</Text>
      <View style={s.card}>
        <Text style={s.label}>Your name</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholderTextColor={colors.text3} accessibilityLabel="Your name" />
        <TimeControlPicker value={tc.key} onChange={setTc} />
        <SwitchRow value={isPublic} onChange={setIsPublic} label="Public room">
          <Text style={s.body}>Public room</Text>
        </SwitchRow>
        {isPublic ? (
          <Text style={s.caption}>Public rooms are always rated.</Text>
        ) : (
          <SwitchRow value={rated} onChange={setRated} label="Rated match">
            <Text style={s.body}>Rated match</Text>
            <Text style={s.caption}>{rated ? 'Changes both ratings.' : 'Casual: ratings stay the same.'}</Text>
          </SwitchRow>
        )}
        <Pressable style={s.btn} onPress={() => onCreate(finalName, isPublic, tc, rated)} accessibilityRole="button">
          <Text style={s.btnText}>Create room</Text>
        </Pressable>
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Join with a code</Text>
        <View style={s.row}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            placeholder="ABC-123"
            placeholderTextColor={colors.text3}
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            autoCapitalize="characters"
            accessibilityLabel="Room code"
          />
          <Pressable style={[s.btnSecondary, !code.trim() && s.disabled]} disabled={!code.trim()} onPress={() => onJoin(code.trim(), finalName)} accessibilityRole="button">
            <Text style={s.btnSecondaryText}>Join</Text>
          </Pressable>
        </View>
      </View>

      <PublicRooms onJoin={(c) => onJoin(c, finalName)} onCreatePublic={() => onCreate(finalName, true, tc, false)} onPlayLocal={onPlayLocal} />

      <BackLink label="Home" onPress={onBack} />
    </FormScreen>
  );
};
