import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text } from 'react-native';
import type { LocalSave } from '../../hooks/useLocalMatchSave';
import { Button } from '../ui/Button';
import { LoadFailed } from '../ui/LoadFailed';
import { MAX_FORM } from '../../theme/layout';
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
    <View style={{ width: '100%', maxWidth: MAX_FORM, gap: 8 }}>
      {status === 'failed' && (
        <LoadFailed compact message={t(target === 'account' ? 'save.failedAccount' : 'save.failedDevice', { reason: error ? t(error) : '' }).trim()} onRetry={() => void save.save()} />
      )}
      {status === 'failed' && target === 'account' && (
        <Button kind="secondary" label={t('save.onDeviceInstead')} onPress={() => void save.saveOnDevice()} />
      )}
      {status !== 'failed' && (
        <>
          <Button
            kind="secondary"
            label={saving ? t('save.saving') : t('save.save')}
            onPress={() => void save.save()}
            busy={saving}
            accessibilityHint={target === 'account' ? t('save.hintAccount') : t('save.hintDevice')}
          />
          <Text style={[s.caption, { textAlign: 'center' }]}>{target === 'account' ? t('save.captionAccount') : t('save.captionDevice')}</Text>
          {target === 'device' && onSignIn && <Button kind="quiet" role="link" label={t('save.signIn')} onPress={onSignIn} />}
        </>
      )}
    </View>
  );
};
