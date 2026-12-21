// Email-or-username sign-in and sign-up fields, shared by the login gate and the
// Account screen. Errors are shown here; the callers only run the request.
import { useEffect, useRef, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { isPasswordResetAvailable } from '../../services/supabase.service';
import { errorKeyOf, type ErrorKey } from '../../utils/errorMessage';
import { AUTH_ERROR, isEmail, validateIdentifier, validateNewPassword, validatePassword, validateUsername } from '../../utils/authValidation';
import { OAuthButtons } from './OAuthButtons';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { authStyles as s } from './styles';

export type CredentialsMode = 'signIn' | 'signUp';

interface Props {
  mode: CredentialsMode;
  onSignIn: (identifier: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string, username: string) => Promise<void>;
  showOAuth?: boolean;
}

export const CredentialsForm: FC<Props> = ({ mode, onSignIn, onSignUp, showOAuth = false }) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<ErrorKey | null>(null);
  const [forgot, setForgot] = useState(false);
  const running = useRef(false);
  const signIn = mode === 'signIn';

  useEffect(() => { setErrorMsg(null); setForgot(false); }, [mode]);

  const submit = async (): Promise<void> => {
    if (running.current) return;
    const invalid = signIn
      ? validateIdentifier(email) ?? validatePassword(password)
      : (isEmail(email.trim()) ? null : AUTH_ERROR.email) ?? validateUsername(username) ?? validateNewPassword(password);
    setErrorMsg(invalid);
    if (invalid) return;
    running.current = true;
    setSubmitting(true);
    try {
      if (signIn) await onSignIn(email, password);
      else await onSignUp(email.trim(), password, username);
    } catch (err) {
      console.warn('[login] failed:', err);
      setErrorMsg(errorKeyOf(err));
    } finally {
      running.current = false;
      setSubmitting(false);
    }
  };

  if (forgot) return <ForgotPasswordForm initialEmail={email} onBack={() => setForgot(false)} />;

  return (
    <View>
      {!signIn && (
        <>
          <Text style={s.label}>{t('auth.username')}</Text>
          <TextInput style={s.input} value={username} onChangeText={setUsername} placeholderTextColor={colors.text3} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" textContentType="username" accessibilityLabel={t('auth.username')} />
        </>
      )}
      <Text style={s.label}>{signIn ? t('auth.emailOrUsername') : t('auth.emailAddress')}</Text>
      <TextInput
        style={s.input}
        value={email}
        onChangeText={setEmail}
        placeholder={signIn ? t('auth.emailOrUsernamePlaceholder') : t('auth.emailPlaceholder')}
        placeholderTextColor={colors.text3}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={signIn ? 'default' : 'email-address'}
        autoComplete={signIn ? 'username' : 'email'}
        textContentType={signIn ? 'username' : 'emailAddress'}
        accessibilityLabel={signIn ? t('auth.emailOrUsername') : t('auth.emailAddress')}
      />
      <Text style={s.label}>{t('auth.password')}</Text>
      <TextInput
        style={s.input}
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        placeholderTextColor={colors.text3}
        secureTextEntry
        autoComplete={signIn ? 'current-password' : 'new-password'}
        textContentType={signIn ? 'password' : 'newPassword'}
        accessibilityLabel={t('auth.password')}
      />
      {signIn && isPasswordResetAvailable() ? (
        <Pressable style={s.link} onPress={() => setForgot(true)} accessibilityRole="button">
          <Text style={s.linkText}>{t('auth.forgot')}</Text>
        </Pressable>
      ) : null}
      {errorMsg && <Text style={s.error} accessibilityRole="alert">{t(errorMsg)}</Text>}
      <Pressable style={[s.btn, submitting && s.btnOff]} onPress={() => void submit()} disabled={submitting} accessibilityRole="button" accessibilityState={{ disabled: submitting, busy: submitting }}>
        <Text style={s.btnText}>{submitting ? t('auth.submitting') : signIn ? t('auth.signIn') : t('auth.createAccount')}</Text>
      </Pressable>
      {showOAuth ? <OAuthButtons /> : null}
    </View>
  );
};
