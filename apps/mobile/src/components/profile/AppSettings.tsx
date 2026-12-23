import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { storageService } from '../../services/storage.service';
import { useLanguage } from '../../hooks/useLanguage';
import { usePrefsStore } from '../../stores/prefsStore';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ListGroup, ListRow, ListSwitch } from '../ui/ListGroup';
import { Segmented } from '../ui/Segmented';

/** The app on this phone: its language, its motion and what it keeps. */
export const AppSettings: FC = () => {
  const { t } = useTranslation();
  const { language, choose } = useLanguage();
  const reduceMotion = usePrefsStore((s) => s.reduceMotion);
  const setPref = usePrefsStore((s) => s.setPref);
  // null until counted (or if it can't be): the question then just doesn't give a number.
  const [saved, setSaved] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => { void storageService.getMatchHistory().then((h) => setSaved(h.length)).catch(() => {}); }, []);

  const clear = async (): Promise<void> => {
    await storageService.clearMatchHistory();
    setSaved(0);
    setClearing(false);
  };

  return (
    <>
      <ListGroup title={t('settings.app')}>
        <View style={styles.language}>
          <Segmented label={t('settings.language')} value={language} onChange={(l) => void choose(l)} options={[{ value: 'en', label: t('settings.languages.en') }, { value: 'es', label: t('settings.languages.es') }]} />
        </View>
        <ListSwitch icon="motion" label={t('settings.reduceMotion')} on={reduceMotion} onChange={(v) => setPref('reduceMotion', v)} />
        <ListRow icon="trash" label={saved === 0 ? t('settings.noHistory') : t('settings.clearHistory')} onPress={() => setClearing(true)} disabled={saved === 0} />
      </ListGroup>
      <ConfirmDialog
        visible={clearing}
        title={t('settings.clearTitle')}
        message={saved === null ? t('settings.clearBodyUnknown') : t('settings.clearBody', { count: saved })}
        confirmLabel={t('settings.clearConfirm')}
        onConfirm={clear}
        onCancel={() => setClearing(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({ language: { padding: 10 } });
