// Reusable yes/no confirmation. Modal's onRequestClose is Android Back, so Back
// cancels it instead of reaching the screen underneath.
import type { FC } from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';

interface Props {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: FC<Props> = ({ visible, title, message, confirmLabel, cancelLabel = 'Cancel', destructive = true, onConfirm, onCancel }) => (
  // The Modal is its own window: the translucent flags let the backdrop cover the system bars,
  // and it needs its own provider and SafeAreaView to keep the card clear of them.
  <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onCancel}>
    <SafeAreaProvider>
      <SafeAreaView style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.row}>
            <Pressable style={[styles.btn, styles.cancel]} onPress={onCancel} accessibilityRole="button">
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable style={[styles.btn, destructive ? styles.danger : styles.primary]} onPress={onConfirm} accessibilityRole="button">
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 20, gap: 12 },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  message: { color: colors.text2, fontSize: 14 },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { ...touchBox, flex: 1, borderRadius: radii.sm, paddingVertical: 12, alignItems: 'center' },
  cancel: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  cancelText: { color: colors.text },
  danger: { backgroundColor: colors.error },
  primary: { backgroundColor: colors.blueFill },
  confirmText: { color: '#fff', fontWeight: '600' },
});
