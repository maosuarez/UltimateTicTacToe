import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, StyleSheet } from 'react-native';
import { useGameStore } from '../../stores/gameStore';
import { Mark } from '../game/Mark';
import { DemoArea } from '../home/DemoArea';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { FormScreen } from '../ui/FormScreen';
import { ScreenHeader } from '../ui/ScreenHeader';
import { DEFAULT_NAME_O, DEFAULT_NAME_X, displayLocalName } from '../../utils/playerName';
import { GUTTER, MAX_FORM } from '../../theme/layout';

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
  const start = (): void => onStart(stored(nameX, DEFAULT_NAME_X, t('players.defaultX')), stored(nameO, DEFAULT_NAME_O, t('players.defaultO')));
  return (
    <FormScreen
      header={<ScreenHeader title={t('local.title')} subtitle={t('home.local.body')} onBack={onHome} backLabel={t('local.backHome')} />}
      footer={<Button label={t('local.start')} onPress={start} />}
      contentStyle={styles.content}
    >
      <DemoArea />
      <View style={styles.form}>
        <Field label={t('local.nameX')} mark={<Mark player="X" size={14} />} value={nameX} onChangeText={setNameX} autoCorrect={false} selectTextOnFocus />
        <Field label={t('local.nameO')} mark={<Mark player="O" size={14} />} value={nameO} onChangeText={setNameO} autoCorrect={false} selectTextOnFocus />
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  content: { gap: 16, paddingHorizontal: GUTTER, paddingTop: 4 },
  form: { width: '100%', maxWidth: MAX_FORM, alignSelf: 'center', gap: 14 },
});
