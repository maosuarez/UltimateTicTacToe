// Password reset request. The answer is the same whether or not the address has an
// account, so the screen cannot be used to find out who is registered.
import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { usePasswordReset } from '../../hooks/usePasswordReset';
import { AUTH_TEXT, isEmail } from '../../utils/authValidation';
import { BackLink } from '../ui/BackLink';
import { authStyles as s } from './styles';

interface Props {
  /** What was typed in the sign-in field; kept when it already is an email. */
  initialEmail: string;
  onBack: () => void;
}

export const ForgotPasswordForm: FC<Props> = ({ initialEmail, onBack }) => {
  const [email, setEmail] = useState(initialEmail.includes('@') ? initialEmail.trim() : '');
  const [invalid, setInvalid] = useState<string | null>(null);
  const reset = usePasswordReset();

  const submit = (): void => {
    // A username is not accepted here: looking it up would reveal which names exist.
    if (!isEmail(email.trim())) { setInvalid(AUTH_TEXT.resetEmail); return; }
    setInvalid(null);
    void reset.request(email);
  };
  const error = invalid ?? reset.error;

  return (
    <View>
      <Text style={s.note}>Enter your email and we'll send you a link to reset your password.</Text>
      <Text style={s.label}>Email address</Text>
      <TextInput
        style={s.input}
        value={email}
        onChangeText={setEmail}
        placeholder="player@example.com"
        placeholderTextColor={colors.text3}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        accessibilityLabel="Email address"
      />
      {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
      {reset.sent ? <Text style={s.note} accessibilityRole="alert">If that email exists, we've sent a reset link.</Text> : null}
      <Pressable style={[s.btn, reset.sending && s.btnOff]} onPress={submit} disabled={reset.sending} accessibilityRole="button" accessibilityState={{ disabled: reset.sending, busy: reset.sending }}>
        <Text style={s.btnText}>{reset.sending ? 'Sending...' : reset.sent ? 'Send again' : 'Send reset link'}</Text>
      </Pressable>
      <BackLink label="Back to sign in" onPress={onBack} />
    </View>
  );
};
