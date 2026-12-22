import type { FC, ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { GUTTER } from '../../theme/layout';
import { MIN_TOUCH } from '../../theme/touch';
import { BackButton } from './BackButton';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  /** Shown on screens that are not reached from the tab bar. */
  onBack?: () => void;
  /** Spoken name of the back button when it does more than go back. */
  backLabel?: string;
}

export const ScreenHeader: FC<ScreenHeaderProps> = ({ title, subtitle, right, onBack, backLabel }) => (
  <View style={styles.row}>
    {onBack ? <BackButton onPress={onBack} label={backLabel} /> : null}
    <View style={{ flex: 1 }}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
    {right}
  </View>
);

const styles = StyleSheet.create({
  // As tall as a control, with or without one, so titles sit at the same height on every screen.
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: MIN_TOUCH + 16, paddingHorizontal: GUTTER, paddingVertical: 8 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  subtitle: { color: colors.text2, fontSize: 13, marginTop: 2 },
});
