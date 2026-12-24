import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@ultimate-tricki/ui';
import { accountAvatarUrl, parsePresetAvatarId, presetAvatarUrl, type PlayerAvatarId } from '@ultimate-tricki/ui/avatars';
import { useUserStore } from '../../stores/userStore';
import { errorKeyOf, type ErrorKey } from '../../utils/errorMessage';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Sheet } from '../ui/Sheet';
import { AvatarGrid } from './AvatarGrid';

/** Part of the screen for the figures: about three rows and the edge of the next, which says there are more. */
const GRID_SHARE = 0.36;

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
  const { height } = useSafeAreaFrame();
  const { top, bottom } = useSafeAreaInsets();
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
    <Sheet visible={visible} title={t('profile.editTitle')} dim onClose={onClose}>
      <View style={styles.who}>
        <Avatar name={username} userId={userId} avatarUrl={figure === null ? avatarUrl : presetAvatarUrl(figure)} size={72} />
        <Field label={t('auth.username')} value={name} onChangeText={setName} editable={!saving} autoCapitalize="none" autoCorrect={false} maxLength={20} returnKeyType="done" />
      </View>
      <Text style={styles.label}>{t('avatars.title')}</Text>
      <ScrollView style={[styles.figures, { maxHeight: Math.max(150, (height - top - bottom) * GRID_SHARE) }]} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
        <AvatarGrid value={figure ?? parsePresetAvatarId(accountAvatarUrl(avatarUrl, userId))} disabled={saving} onChange={setFigure} />
      </ScrollView>
      <Text style={styles.hint}>{t('avatars.hint')}</Text>
      {error ? <Text style={styles.error} accessibilityRole="alert">{t(error)}</Text> : null}
      <Button label={t('common.save')} onPress={() => void save()} busy={saving} />
    </Sheet>
  );
};

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  figures: { flexGrow: 0, flexShrink: 1 },
  label: { color: colors.text2, fontSize: 14, fontWeight: '600' },
  hint: { color: colors.text2, fontSize: 13 },
  error: { color: colors.redHi, fontSize: 14, lineHeight: 20 },
});
