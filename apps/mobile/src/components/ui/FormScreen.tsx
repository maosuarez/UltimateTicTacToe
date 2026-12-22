// The frame of a screen: a fixed header, content that scrolls only when it does not
// fit, and the main action fixed at the bottom, by the thumb and above the keyboard.
// Android draws edge to edge (targetSdk 36), so the window is NOT resized by the
// keyboard and 'padding' is needed there too; iOS never resizes either.
// Insets are not applied here: App applies them once, at the root.
import type { FC, ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@ultimate-tricki/ui';
import { GUTTER, MAX_FORM } from '../../theme/layout';

interface Props {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  header?: ReactNode;
  /** Main actions; they never scroll away. */
  footer?: ReactNode;
}

export const FormScreen: FC<Props> = ({ children, contentStyle, header, footer }) => {
  // The keyboard is measured from the top of the window; this view starts below the inset.
  const { top } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding" keyboardVerticalOffset={top}>
      {header}
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        alwaysBounceVertical={false}
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1 },
  footer: { width: '100%', maxWidth: MAX_FORM + 2 * GUTTER, alignSelf: 'center', gap: 10, paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 16 },
});
