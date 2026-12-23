import type { FC, ReactNode } from 'react';
import { Pressable, Switch, StyleSheet, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';

interface Props {
  value: boolean;
  onChange: (value: boolean) => void;
  label: string;
  children: ReactNode;
}

// The native switch is smaller than 44 points: the whole row is the control.
export const SwitchRow: FC<Props> = ({ value, onChange, label, children }) => (
  <Pressable style={styles.row} onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label}>
    <View style={{ flex: 1 }}>{children}</View>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Switch value={value} thumbColor="#fff" trackColor={{ true: colors.blue, false: colors.border }} />
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  row: { ...touchBox, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
