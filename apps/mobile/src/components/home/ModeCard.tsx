import type { FC } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from '../ui/Icon';

interface Props {
  icon: IconName;
  title: string;
  body: string;
  onPress: () => void;
  /** The main choice stands out from the others. */
  featured?: boolean;
}

/** One way to play, on the home screen. */
export const ModeCard: FC<Props> = ({ icon, title, body, onPress, featured = false }) => (
  <Pressable style={({ pressed }) => [styles.card, featured && styles.featured, pressed && styles.pressed]} onPress={onPress} accessibilityRole="button">
    <View style={[styles.icon, featured && styles.iconFeatured]}>
      <Icon name={icon} size={24} color={featured ? '#fff' : colors.blueHi} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
    <Icon name="chev-r" size={20} color={colors.text3} />
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    ...touchBox,
    justifyContent: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
  },
  featured: { backgroundColor: colors.blueDim, borderColor: colors.blue },
  pressed: { backgroundColor: colors.cardHi, borderColor: colors.blueHi },
  icon: { width: 44, height: 44, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueDim },
  iconFeatured: { backgroundColor: colors.blueFill },
  title: { color: colors.text, fontSize: 17, fontWeight: '600' },
  body: { color: colors.text2, fontSize: 13, marginTop: 2 },
});
