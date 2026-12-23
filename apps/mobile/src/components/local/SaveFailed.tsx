import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { LocalSave } from '../../hooks/useLocalMatchSave';
import { MAX_FORM } from '../../theme/layout';
import { Button } from '../ui/Button';
import { LoadFailed } from '../ui/LoadFailed';

/** Matches save themselves; this only shows when one could not be, with what can be done. */
export const SaveFailed: FC<{ save: LocalSave }> = ({ save }) => {
  const { t } = useTranslation();
  if (save.status !== 'failed') return null;
  const toAccount = save.target === 'account';
  return (
    <View style={styles.box}>
      <LoadFailed compact message={t(toAccount ? 'save.failedAccount' : 'save.failedDevice', { reason: save.error ? t(save.error) : '' }).trim()} onRetry={() => void save.save()} />
      {toAccount && <Button kind="quiet" label={t('save.onDeviceInstead')} onPress={() => void save.saveOnDevice()} />}
    </View>
  );
};

const styles = StyleSheet.create({ box: { width: '100%', maxWidth: MAX_FORM } });
