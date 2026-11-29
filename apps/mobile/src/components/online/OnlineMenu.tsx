import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable, Switch, ScrollView } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { TimeControlPicker, TIME_CONTROLS, type TimeControlOption } from './TimeControlPicker';
import { PublicRooms } from './PublicRooms';
import { onlineStyles as s } from './styles';

interface Props {
  defaultName: string;
  hostElo: number;
  onCreate: (name: string, isPublic: boolean, elo: number, tc: TimeControlOption) => void;
  onJoin: (code: string, name: string) => void;
  onBack: () => void;
}

export const OnlineMenu: FC<Props> = ({ defaultName, hostElo, onCreate, onJoin, onBack }) => {
  const [name, setName] = useState(defaultName);
  const [code, setCode] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [tc, setTc] = useState<TimeControlOption>(TIME_CONTROLS[0]);
  const finalName = name.trim() || 'Player';

  return (
    <ScrollView style={s.page} contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
      <Text style={s.h1}>Online Multiplayer</Text>
      <View style={s.card}>
        <Text style={s.label}>Your name</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholderTextColor={colors.text3} />
        <TimeControlPicker value={tc.key} onChange={setTc} />
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={s.body}>Public room</Text>
          <Switch value={isPublic} onValueChange={setIsPublic} trackColor={{ true: colors.blue, false: colors.border }} />
        </View>
        <Pressable style={s.btn} onPress={() => onCreate(finalName, isPublic, hostElo, tc)}>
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
          />
          <Pressable style={[s.btnSecondary, !code.trim() && s.disabled]} disabled={!code.trim()} onPress={() => onJoin(code.trim(), finalName)}>
            <Text style={s.btnSecondaryText}>Join</Text>
          </Pressable>
        </View>
      </View>

      <PublicRooms onJoin={(c) => onJoin(c, finalName)} />

      <Pressable onPress={onBack}>
        <Text style={s.link}>&larr; Home</Text>
      </Pressable>
    </ScrollView>
  );
};
