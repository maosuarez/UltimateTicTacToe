import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text } from 'react-native';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { authStyles as s } from './styles';

const DEFAULT_NAME = 'Guest_7H2K';

export const GuestForm: FC<{ onGuest: (name: string) => void }> = ({ onGuest }) => {
  const { t } = useTranslation();
  const [guestName, setGuestName] = useState(DEFAULT_NAME);
  return (
    <View style={s.form}>
      <Field label={t('auth.guestName')} value={guestName} onChangeText={setGuestName} autoCorrect={false} />
      <Text style={s.note}>{t('auth.guestIntro')}</Text>
      <Button label={t('auth.continueGuest')} onPress={() => onGuest(guestName || DEFAULT_NAME)} />
    </View>
  );
};
