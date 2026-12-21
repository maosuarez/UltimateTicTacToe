// Password reset request. The answer is the same whether or not the address has an
// account, so the screen cannot be used to find out who is registered.
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { usePasswordReset } from '../../hooks/usePasswordReset';
import type { ErrorKey } from '../../utils/errorMessage';
import { AUTH_ERROR, isEmail } from '../../utils/authValidation';
import { BackLink } from '../ui/BackLink';
import { authStyles as s } from './styles';

interface Props {
  /** What was typed in the sign-in field; kept when it already is an email. */
  initialEmail: string;
  onBack: () => void;
}

export const ForgotPasswordForm: FC<Props> = ({ initialEmail, onBack }) => {
  const [email, setEmail] = useState(initialEmail.includes('@') ? initialEmail.trim() : '');
  const { t } = useTranslation();
  const [invalid, setInvalid] = useState<ErrorKey | null>(null);
  const reset = usePasswordReset();

  const submit = (): void => {
    // A username is not accepted here: looking it up would reveal which names exist.
    if (!isEmail(email.trim())) { setInvalid(AUTH_ERROR.resetEmail); return; }
    setInvalid(null);
    void reset.request(email);
  };
  const error = invalid ?? reset.error;

  return (
    <View>
      <Text style={s.note}>{t('auth.resetNote')}</Text>
      <Text style={s.label}>{t('auth.emailAddress')}</Text>
      <TextInput
        style={s.input}
        value={email}
        onChangeText={setEmail}
        placeholder={t('auth.emailPlaceholder')}
        placeholderTextColor={colors.text3}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        accessibilityLabel={t('auth.emailAddress')}
      />
      {error ? <Text style={s.error} accessibilityRole="alert">{t(error)}</Text> : null}
      {reset.sent ? <Text style={s.note} accessibilityRole="alert">{t('auth.resetSent')}</Text> : null}
      <Pressable style={[s.btn, reset.sending && s.btnOff]} onPress={submit} disabled={reset.sending} accessibilityRole="button" accessibilityState={{ disabled: reset.sending, busy: reset.sending }}>
        <Text style={s.btnText}>{reset.sending ? t('auth.sending') : reset.sent ? t('auth.sendAgain') : t('auth.sendLink')}</Text>
      </Pressable>
      <BackLink label={t('auth.backToSignIn')} onPress={onBack} />
    </View>
  );
};
