import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable } from 'react-native';
import type { LocalSave } from '../../hooks/useLocalMatchSave';
import { LoadFailed } from '../ui/LoadFailed';
import { onlineStyles as s } from '../online/styles';

interface Props {
  save: LocalSave;
  /** Guests can sign in to keep matches in an account; null hides the link. */
  onSignIn: (() => void) | null;
}

/** The one Save of a local game, its outcome, and what to do when the cloud fails. */
export const SaveActions: FC<Props> = ({ save, onSignIn }) => {
  const { t } = useTranslation();
  const { status, target, savedTo, error } = save;
  if (status === 'saved') {
    return <Text style={s.body} accessibilityRole="alert">{savedTo === 'account' ? t('save.savedAccount') : t('save.savedDevice')}</Text>;
  }
  const saving = status === 'saving';
  return (
    <View style={{ alignSelf: 'stretch', gap: 8 }}>
      {status === 'failed' && (
        <LoadFailed compact message={t(target === 'account' ? 'save.failedAccount' : 'save.failedDevice', { reason: error ? t(error) : '' }).trim()} onRetry={() => void save.save()} />
      )}
      {status === 'failed' && target === 'account' && (
        <Pressable style={s.btnSecondary} onPress={() => void save.saveOnDevice()} accessibilityRole="button">
          <Text style={s.btnSecondaryText}>{t('save.onDeviceInstead')}</Text>
        </Pressable>
      )}
      {status !== 'failed' && (
        <>
          <Pressable
            style={[s.btnSecondary, saving && s.disabled]}
            onPress={() => void save.save()}
            disabled={saving}
            accessibilityRole="button"
            accessibilityState={{ disabled: saving, busy: saving }}
            accessibilityHint={target === 'account' ? t('save.hintAccount') : t('save.hintDevice')}
          >
            <Text style={s.btnSecondaryText}>{saving ? t('save.saving') : t('save.save')}</Text>
          </Pressable>
          <Text style={[s.caption, { textAlign: 'center' }]}>{target === 'account' ? t('save.captionAccount') : t('save.captionDevice')}</Text>
          {target === 'device' && onSignIn && (
            <Pressable style={s.link} onPress={onSignIn} accessibilityRole="link">
              <Text style={s.linkText}>{t('save.signIn')}</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
};
