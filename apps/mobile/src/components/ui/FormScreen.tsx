// Shared container for every screen with text fields: scrolls, keeps taps working
// while the keyboard is open, and lifts content above the keyboard.
// Android draws edge to edge (targetSdk 36), so the window is NOT resized by the
// keyboard and 'padding' is needed there too; iOS never resizes either.
// Insets are not applied here: App applies them once, at the root.
import type { FC, ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@ultimate-tricki/ui';

interface Props {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}

export const FormScreen: FC<Props> = ({ children, contentStyle }) => (
  <KeyboardAvoidingView style={styles.root} behavior="padding">
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      {children}
    </ScrollView>
  </KeyboardAvoidingView>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1 },
});
