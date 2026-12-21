import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { authStyles as s } from './styles';

const DEFAULT_NAME = 'Guest_7H2K';

export const GuestForm: FC<{ onGuest: (name: string) => void }> = ({ onGuest }) => {
  const { t } = useTranslation();
  const [guestName, setGuestName] = useState(DEFAULT_NAME);
  return (
    <View>
      <Text style={s.label}>{t('auth.guestName')}</Text>
      <TextInput style={s.input} value={guestName} onChangeText={setGuestName} placeholderTextColor={colors.text3} accessibilityLabel={t('auth.guestName')} />
      <Text style={s.caption}>{t('auth.guestIntro')}</Text>
      <Pressable style={s.btn} onPress={() => onGuest(guestName || DEFAULT_NAME)} accessibilityRole="button">
        <Text style={s.btnText}>{t('auth.continueGuest')}</Text>
      </Pressable>
    </View>
  );
};
