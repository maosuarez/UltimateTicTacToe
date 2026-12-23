import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { accountAvatarUrl, parsePresetAvatarId, presetAvatarUrl, type PlayerAvatarId } from '@ultimate-tricki/ui/avatars';
import { useUserStore } from '../../stores/userStore';
import { errorKeyOf, type ErrorKey } from '../../utils/errorMessage';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Sheet } from '../ui/Sheet';
import { AvatarGrid } from './AvatarGrid';

/** Everything in the sheet that is not the grid. */
const AROUND_GRID = 330;

interface Props {
  visible: boolean;
  userId: string;
  username: string;
  avatarUrl: string | null;
  onClose: () => void;
  onSaved: () => void;
}

/** The account's name and avatar, saved together; the only place on the phone to change them. */
export const EditProfileSheet: FC<Props> = ({ visible, userId, username, avatarUrl, onClose, onSaved }) => {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const updateUsername = useUserStore((s) => s.updateUsername);
  const updateAvatarUrl = useUserStore((s) => s.updateAvatarUrl);
  const [name, setName] = useState(username);
  const [figure, setFigure] = useState<PlayerAvatarId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(username);
    setFigure(null);
    setError(null);
  }, [visible, username]);

  const save = async (): Promise<void> => {
    if (saving) return;
    setSaving(true);
    setError(null);
    let changed = false;
    try {
      if (name.trim() !== username) { await updateUsername(name); changed = true; }
      if (figure !== null) { await updateAvatarUrl(presetAvatarUrl(figure)); changed = true; }
      onClose();
    } catch (err) {
      console.warn('[profile] not saved:', err);
      setError(errorKeyOf(err));
    } finally {
      setSaving(false);
      if (changed) onSaved();
    }
  };

  return (
    <Sheet visible={visible} title={t('profile.editTitle')} onClose={onClose}>
      <Field label={t('auth.username')} value={name} onChangeText={setName} editable={!saving} autoCapitalize="none" autoCorrect={false} maxLength={20} returnKeyType="done" />
      <Text style={styles.label}>{t('avatars.title')}</Text>
      <ScrollView style={{ maxHeight: Math.max(150, Math.min(460, height - AROUND_GRID)) }} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
        <AvatarGrid value={figure ?? parsePresetAvatarId(accountAvatarUrl(avatarUrl, userId))} disabled={saving} onChange={setFigure} />
      </ScrollView>
      <Text style={styles.hint}>{t('avatars.hint')}</Text>
      {error ? <Text style={styles.error} accessibilityRole="alert">{t(error)}</Text> : null}
      <Button label={t('common.save')} onPress={() => void save()} busy={saving} />
    </Sheet>
  );
};

const styles = StyleSheet.create({
  label: { color: colors.text2, fontSize: 14, fontWeight: '600' },
  hint: { color: colors.text2, fontSize: 13 },
  error: { color: colors.redHi, fontSize: 14, lineHeight: 20 },
});
