import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { useGameStore } from '../../stores/gameStore';
import { FormScreen } from '../ui/FormScreen';
import { onlineStyles as s } from '../online/styles';

interface Props {
  onStart: (nameX: string, nameO: string) => void;
  onHome: () => void;
}

export const LocalSetupForm: FC<Props> = ({ onStart, onHome }) => {
  const [nameX, setNameX] = useState(() => useGameStore.getState().playerX);
  const [nameO, setNameO] = useState(() => useGameStore.getState().playerO);
  return (
    <FormScreen contentStyle={[s.center, { flexGrow: 1, backgroundColor: colors.bg, gap: 20, padding: 24 }]}>
      <Text style={s.h1} accessibilityRole="header">Local PvP</Text>
      <View style={{ width: '100%', maxWidth: 320, gap: 12 }}>
        <Text style={s.label}>Player X name</Text>
        <TextInput style={s.input} value={nameX} onChangeText={setNameX} placeholderTextColor={colors.text3} accessibilityLabel="Player X name" />
        <Text style={s.label}>Player O name</Text>
        <TextInput style={s.input} value={nameO} onChangeText={setNameO} placeholderTextColor={colors.text3} accessibilityLabel="Player O name" />
        <Pressable style={s.btn} onPress={() => onStart(nameX.trim() || 'Player X', nameO.trim() || 'Player O')} accessibilityRole="button">
          <Text style={s.btnText}>Start game</Text>
        </Pressable>
        <Pressable style={s.link} onPress={onHome} accessibilityRole="button">
          <Text style={s.linkText}>&larr; Back to home</Text>
        </Pressable>
      </View>
    </FormScreen>
  );
};
