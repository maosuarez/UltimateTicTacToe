import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { ROOM_CODE_LENGTH, cleanRoomCode } from '../../utils/roomCode';

interface Props {
  /** Only the characters, without the hyphen. */
  value: string;
  onChange: (chars: string) => void;
  onSubmit: () => void;
}

const HALVES = [[0, 1, 2], [3, 4, 5]] as const;

/** One box per character, hyphen included. A single see-through field lies over them, so typing, deleting and pasting are the phone's own. */
export const RoomCodeInput: FC<Props> = ({ value, onChange, onSubmit }) => {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const next = Math.min(value.length, ROOM_CODE_LENGTH - 1);
  const box = (i: number) => (
    <View key={i} style={[styles.box, value[i] !== undefined && styles.filled, focused && i === next && styles.next]}>
      <Text style={styles.char} maxFontSizeMultiplier={1.2}>{value[i] ?? ''}</Text>
    </View>
  );
  return (
    <View>
      <View style={styles.boxes} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        {HALVES[0].map(box)}
        <View style={styles.hyphen} />
        {HALVES[1].map(box)}
      </View>
      <TextInput
        style={styles.field}
        value={value}
        onChangeText={(typed) => onChange(cleanRoomCode(typed))}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={t('online.roomCode')}
        accessibilityHint={t('online.codeHint')}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        // Android's only keyboard without suggestions, which would hold back what is typed.
        keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
        returnKeyType="go"
        caretHidden
      />
    </View>
  );
};

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  box: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.borderHi, borderRadius: radii.md },
  filled: { backgroundColor: colors.card },
  next: { borderColor: colors.blue, backgroundColor: colors.blueDim },
  char: { color: colors.text, fontSize: 24, fontWeight: '700' },
  hyphen: { width: 10, height: 3, borderRadius: 2, backgroundColor: colors.text3 },
  // Tiny text at the start: a tap anywhere lands after the last character.
  field: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, minHeight: 56, padding: 0, color: 'transparent', backgroundColor: 'transparent', fontSize: 1 },
});
