import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { authStyles as s } from './styles';

const DEFAULT_NAME = 'Guest_7H2K';

export const GuestForm: FC<{ onGuest: (name: string) => void }> = ({ onGuest }) => {
  const [guestName, setGuestName] = useState(DEFAULT_NAME);
  return (
    <View>
      <Text style={s.label}>Temporary display name</Text>
      <TextInput style={s.input} value={guestName} onChangeText={setGuestName} placeholderTextColor={colors.text3} accessibilityLabel="Temporary display name" />
      <Text style={s.caption}>Play without an account. Your progress will not be saved and you cannot play ranked matches.</Text>
      <Pressable style={s.btn} onPress={() => onGuest(guestName || DEFAULT_NAME)} accessibilityRole="button">
        <Text style={s.btnText}>Continue as Guest</Text>
      </Pressable>
    </View>
  );
};
