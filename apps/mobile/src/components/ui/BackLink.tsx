import type { FC } from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { touchLink } from '../../theme/touch';
import { Icon } from './Icon';

interface Props {
  label: string;
  onPress: () => void;
  /** Spoken name when it should differ from the visible text. */
  accessibilityLabel?: string;
}

/** Text link that leaves the screen, led by an arrow. */
export const BackLink: FC<Props> = ({ label, onPress, accessibilityLabel }) => (
  <Pressable style={styles.link} onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
    <Icon name="arrow-l" size={16} color={colors.text2} />
    <Text style={styles.text}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  link: { ...touchLink, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  text: { color: colors.text2, textAlign: 'center' },
});
