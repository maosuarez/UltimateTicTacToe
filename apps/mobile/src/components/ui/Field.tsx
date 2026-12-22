import { useState, type ComponentRef, type FC, type ReactNode, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox, touchField } from '../../theme/touch';
import { Icon } from './Icon';

interface Props extends TextInputProps {
  label: string;
  /** Drawn before the label, e.g. the player's mark. */
  mark?: ReactNode;
  /** A password: hidden, with a button to see it. */
  secret?: boolean;
  /** The label is only spoken, where the screen already says what the field is for. */
  hideLabel?: boolean;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

/** Text field with its label always visible above it. */
export const Field: FC<Props> = ({ label, mark, secret = false, hideLabel = false, style, onFocus, onBlur, ...input }) => {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      {hideLabel ? null : (
        <View style={styles.head}>
          {mark}
          <Text style={styles.label}>{label}</Text>
        </View>
      )}
      <View>
        <TextInput
          style={[styles.input, secret && styles.withEye, focused && styles.focused, style]}
          placeholderTextColor={colors.text3}
          accessibilityLabel={label}
          secureTextEntry={secret && !shown}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          {...input}
        />
        {secret ? (
          <Pressable style={styles.eye} onPress={() => setShown(!shown)} accessibilityRole="button" accessibilityLabel={t(shown ? 'auth.hidePassword' : 'auth.showPassword')}>
            <Icon name={shown ? 'eye-off' : 'eye'} color={colors.text2} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  field: { flexGrow: 1, flexShrink: 1, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { color: colors.text2, fontSize: 13, fontWeight: '500' },
  // 16 is the size phones read well and do not zoom into. A field in a row may shrink instead of pushing its button out.
  input: { ...touchField, minWidth: 0, paddingHorizontal: 14, paddingVertical: 10, color: colors.text, fontSize: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.borderHi, borderRadius: radii.md },
  withEye: { paddingRight: 52 },
  focused: { borderColor: colors.blue },
  eye: { ...touchBox, position: 'absolute', right: 0, top: 0, bottom: 0, alignItems: 'center' },
});
