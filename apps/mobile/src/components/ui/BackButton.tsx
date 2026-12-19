import type { FC } from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';

interface Props {
  onPress: () => void;
  label?: string;
}

/** Back control that leaves through the screen history, like Android Back. */
export const BackButton: FC<Props> = ({ onPress, label = 'Back' }) => (
  <Pressable style={styles.btn} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
    <Text style={styles.glyph}>‹</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  btn: { ...touchBox, alignItems: 'center', marginLeft: -8, marginRight: 4 },
  glyph: { color: colors.text, fontSize: 30, lineHeight: 34 },
});
