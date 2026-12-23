// A panel that comes up from the bottom of the screen. A Modal, so Android Back and a
// tap outside close it and screen readers stay inside; what is behind stays in sight.
import type { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@ultimate-tricki/ui';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { MAX_CONTENT } from '../../theme/layout';
import { touchBox } from '../../theme/touch';
import { Icon } from './Icon';

interface Props {
  visible: boolean;
  title: string;
  /** Beside the close button. */
  action?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export const Sheet: FC<Props> = ({ visible, title, action, onClose, children }) => {
  const { t } = useTranslation();
  const reduced = useReduceMotion();
  return (
    <Modal visible={visible} transparent animationType={reduced === false ? 'slide' : 'none'} statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <SafeAreaProvider>
        <View style={styles.root}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} testID="sheet-backdrop" />
          <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.sheet} role="dialog" aria-modal accessibilityLabel={title} accessibilityViewIsModal>
            <View style={styles.head}>
              <Text style={styles.title} accessibilityRole="header">{title}</Text>
              {action}
              <Pressable style={styles.close} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')}>
                <Icon name="x" color={colors.text2} />
              </Pressable>
            </View>
            <View style={styles.body}>{children}</View>
          </SafeAreaView>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center', backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0, borderColor: colors.borderHi },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 8, paddingTop: 8 },
  title: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700' },
  close: { ...touchBox, alignItems: 'center' },
  body: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
});
