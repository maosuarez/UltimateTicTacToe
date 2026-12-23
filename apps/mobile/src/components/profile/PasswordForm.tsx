import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { useUserStore } from '../../stores/userStore';
import { validateNewPassword } from '../../utils/authValidation';
import { errorKeyOf, type ErrorKey } from '../../utils/errorMessage';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';

/** A new password for the signed-in account. */
export const PasswordForm: FC<{ onCancel: () => void; onSaved: () => void }> = ({ onCancel, onSaved }) => {
  const { t } = useTranslation();
  const updatePassword = useUserStore((s) => s.updatePassword);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);

  const save = async (): Promise<void> => {
    if (saving) return;
    const invalid = validateNewPassword(password);
    setError(invalid);
    if (invalid) return;
    setSaving(true);
    try {
      await updatePassword(password);
      onSaved();
    } catch (err) {
      console.warn('[profile] password not changed:', err);
      setError(errorKeyOf(err));
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <Field label={t('settings.newPassword')} secret value={password} onChangeText={setPassword} editable={!saving} autoFocus autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" onSubmitEditing={() => void save()} />
      {error ? <Text style={styles.error} accessibilityRole="alert">{t(error)}</Text> : null}
      <View style={styles.actions}>
        <Button kind="secondary" label={t('common.cancel')} onPress={onCancel} disabled={saving} style={styles.action} />
        <Button label={t('common.save')} onPress={() => void save()} busy={saving} style={[styles.action, styles.save]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  form: { gap: 12, padding: 16 },
  error: { color: colors.redHi, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
  save: { minHeight: 48 },
});
