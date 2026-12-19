import type { FC } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { BackButton } from './BackButton';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Shown on screens that are not tabs. */
  onBack?: () => void;
}

export const ScreenHeader: FC<ScreenHeaderProps> = ({ title, subtitle, right, onBack }) => (
  <View style={styles.row}>
    {onBack ? <BackButton onPress={onBack} /> : null}
    <View style={{ flex: 1 }}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
    {right}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  title: { color: colors.text, fontSize: 26, fontWeight: '700' },
  subtitle: { color: colors.text2, fontSize: 13, marginTop: 2 },
});
