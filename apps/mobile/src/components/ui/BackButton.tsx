import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon } from './Icon';

interface Props {
  onPress: () => void;
  label?: string;
}

/** Back control that leaves through the screen history, like Android Back. */
export const BackButton: FC<Props> = ({ onPress, label }) => {
  const { t } = useTranslation();
  return (
    <Pressable style={styles.btn} onPress={onPress} accessibilityRole="button" accessibilityLabel={label ?? t('common.back')}>
      <Icon name="chev-l" size={26} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  btn: { ...touchBox, alignItems: 'center', marginLeft: -8, marginRight: 4 },
});
