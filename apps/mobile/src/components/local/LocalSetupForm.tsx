import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { useGameStore } from '../../stores/gameStore';
import { FormScreen } from '../ui/FormScreen';
import { BackLink } from '../ui/BackLink';
import { DEFAULT_NAME_O, DEFAULT_NAME_X, displayLocalName } from '../../utils/playerName';
import { onlineStyles as s } from '../online/styles';

interface Props {
  onStart: (nameX: string, nameO: string) => void;
  onHome: () => void;
}

export const LocalSetupForm: FC<Props> = ({ onStart, onHome }) => {
  const { t } = useTranslation();
  // The default names show in the language on screen; they are stored in English.
  const [nameX, setNameX] = useState(() => displayLocalName(useGameStore.getState().playerX, t));
  const [nameO, setNameO] = useState(() => displayLocalName(useGameStore.getState().playerO, t));
  const stored = (typed: string, defaultName: string, shown: string): string => {
    const name = typed.trim();
    return name === '' || name === shown ? defaultName : name;
  };
  return (
    <FormScreen contentStyle={[s.center, { flexGrow: 1, backgroundColor: colors.bg, gap: 20, padding: 24 }]}>
      <Text style={s.h1} accessibilityRole="header">{t('local.title')}</Text>
      <View style={{ width: '100%', maxWidth: 320, gap: 12 }}>
        <Text style={s.label}>{t('local.nameX')}</Text>
        <TextInput style={s.input} value={nameX} onChangeText={setNameX} placeholderTextColor={colors.text3} accessibilityLabel={t('local.nameX')} />
        <Text style={s.label}>{t('local.nameO')}</Text>
        <TextInput style={s.input} value={nameO} onChangeText={setNameO} placeholderTextColor={colors.text3} accessibilityLabel={t('local.nameO')} />
        <Pressable style={s.btn} onPress={() => onStart(stored(nameX, DEFAULT_NAME_X, t('players.defaultX')), stored(nameO, DEFAULT_NAME_O, t('players.defaultO')))} accessibilityRole="button">
          <Text style={s.btnText}>{t('local.start')}</Text>
        </Pressable>
        <BackLink label={t('local.backHome')} onPress={onHome} />
      </View>
    </FormScreen>
  );
};
