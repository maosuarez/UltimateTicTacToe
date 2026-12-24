import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { GUTTER, MAX_FORM } from '../../theme/layout';
import { ROOM_CODE_LENGTH, formatRoomCode } from '../../utils/roomCode';
import { Button } from '../ui/Button';
import { RoomCodeInput } from './RoomCodeInput';
import { onlineStyles as s } from './styles';

interface Props {
  chars: string;
  onChange: (chars: string) => void;
  onJoin: (code: string) => void;
  minHeight: number;
}

/** The way into a friend's room; it stays over the list of public ones. */
export const JoinWithCode: FC<Props> = ({ chars, onChange, onJoin, minHeight }) => {
  const { t } = useTranslation();
  const ready = chars.length === ROOM_CODE_LENGTH;
  const join = (): void => { if (ready) onJoin(formatRoomCode(chars)); };
  return (
    <View style={[styles.section, { minHeight }]}>
      <View style={styles.form}>
        <View>
          <Text style={styles.title} maxFontSizeMultiplier={1.3}>{t('online.codeTitle')}</Text>
          <Text style={s.caption} maxFontSizeMultiplier={1.3}>{t('online.codeHint')}</Text>
        </View>
        <RoomCodeInput value={chars} onChange={onChange} onSubmit={join} />
        <Button label={t('online.join')} disabled={!ready} onPress={join} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: { justifyContent: 'center', paddingHorizontal: GUTTER, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  form: { width: '100%', maxWidth: MAX_FORM, alignSelf: 'center', gap: 12 },
  title: { color: colors.text, fontSize: 16, fontWeight: '600' },
});
