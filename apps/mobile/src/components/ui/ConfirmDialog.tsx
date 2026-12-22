// Reusable yes/no confirmation. Modal's onRequestClose is Android Back, so Back
// cancels it instead of reaching the screen underneath. onConfirm may be async:
// the dialog then shows progress, and a rejection stays open with the error.
import { useEffect, useRef, useState, type ComponentRef, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { errorKeyOf, type ErrorKey } from '../../utils/errorMessage';

interface Props {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmDialog: FC<Props> = ({ visible, title, message, confirmLabel, cancelLabel, destructive = true, onConfirm, onCancel }) => {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  // A ref, not state: a second tap can arrive before the re-render that disables the button.
  const running = useRef(false);
  const cancelRef = useRef<ComponentRef<typeof Pressable>>(null);

  useEffect(() => {
    running.current = false;
    setBusy(false);
    setError(null);
    // Cancel is the safe default, so keyboard users land on it first.
    if (visible) cancelRef.current?.focus?.();
  }, [visible]);

  const cancel = (): void => { if (!running.current) onCancel(); };
  const confirm = async (): Promise<void> => {
    if (running.current) return;
    running.current = true;
    setError(null);
    try {
      const result = onConfirm();
      if (result instanceof Promise) {
        setBusy(true);
        await result;
        running.current = false;
      }
    } catch (err) {
      console.warn('[confirm] action failed:', err);
      setError(errorKeyOf(err));
      running.current = false;
    }
    setBusy(false);
  };

  return (
    // The Modal is its own window: the translucent flags let the backdrop cover the system bars,
    // and it needs its own provider and SafeAreaView to keep the card clear of them.
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={cancel}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.backdrop}>
          {/* Tapping outside the card cancels; a sibling keeps the card's own taps from reaching it. */}
          <Pressable style={StyleSheet.absoluteFill} onPress={cancel} accessible={false} testID="confirm-backdrop" />
          <View style={styles.card} role="alertdialog" aria-modal accessibilityLabel={title} accessibilityViewIsModal>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            <Text style={styles.message}>{message}</Text>
            {error ? <Text style={styles.error} accessibilityRole="alert">{t(error)}</Text> : null}
            <View style={styles.row}>
              <Pressable ref={cancelRef} style={[styles.btn, styles.cancel, busy && styles.off]} onPress={cancel} disabled={busy} accessibilityRole="button" accessibilityState={{ disabled: busy }}>
                <Text style={styles.cancelText}>{cancelLabel ?? t('common.cancel')}</Text>
              </Pressable>
              <Pressable style={[styles.btn, destructive ? styles.danger : styles.primary]} onPress={() => void confirm()} disabled={busy} accessibilityRole="button" accessibilityState={{ disabled: busy, busy }}>
                {busy ? <ActivityIndicator color="#fff" accessibilityLabel={t('common.working')} /> : <Text style={styles.confirmText}>{confirmLabel}</Text>}
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 20, gap: 12 },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  message: { color: colors.text2, fontSize: 15, lineHeight: 22 },
  error: { color: colors.redHi, fontSize: 14 },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { ...touchBox, flex: 1, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center' },
  off: { opacity: 0.5 },
  cancel: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  cancelText: { color: colors.text },
  danger: { backgroundColor: colors.error },
  primary: { backgroundColor: colors.blueFill },
  confirmText: { color: '#fff', fontWeight: '600' },
});
