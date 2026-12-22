import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { storageService } from '../services/storage.service';
import { useUserStore } from '../stores/userStore';
import { useSignOutConfirm } from '../hooks/useSignOutConfirm';
import { useLanguage } from '../hooks/useLanguage';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ListGroup, ListRow } from '../components/ui/ListGroup';
import { Segmented } from '../components/ui/Segmented';
import { GUTTER } from '../theme/layout';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { PrivacyLink } from '../components/ui/PrivacyLink';
import { useDeleteAccount } from '../hooks/useDeleteAccount';
import { APP_VERSION } from '../utils/appVersion';

interface Props { onBack: () => void }

export const SettingsScreen: FC<Props> = ({ onBack }) => {
  const { t } = useTranslation();
  const { session, isGuest } = useUserStore();
  const signOut = useSignOutConfirm();
  const deletion = useDeleteAccount();
  const { language: lang, choose } = useLanguage();
  // null until counted (or if it can't be): the question then just doesn't give a number.
  const [localCount, setLocalCount] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => { void storageService.getMatchHistory().then((h) => setLocalCount(h.length)).catch(() => {}); }, []);

  const clearHistory = async (): Promise<void> => {
    await storageService.clearMatchHistory();
    setLocalCount(0);
    setClearing(false);
  };
  const nothingToClear = localCount === 0;

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('settings.title')} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.body} alwaysBounceVertical={false}>
        <View style={styles.group}>
          <Text style={styles.section} accessibilityRole="header">{t('settings.language')}</Text>
          <Segmented label={t('settings.language')} value={lang} onChange={(l) => void choose(l)} options={[{ value: 'en', label: t('settings.languages.en') }, { value: 'es', label: t('settings.languages.es') }]} />
        </View>

        <ListGroup title={t('settings.data')}>
          <ListRow icon="trash" label={nothingToClear ? t('settings.noHistory') : t('settings.clearHistory')} onPress={() => setClearing(true)} disabled={nothingToClear} />
        </ListGroup>

        <ListGroup title={t('settings.session')}>
          <ListRow icon="log-out" label={session || isGuest ? t('settings.signOut') : t('settings.notSignedIn')} onPress={signOut.ask} disabled={!(session || isGuest)} danger />
          {session ? <ListRow icon="trash" label={t('deleteAccount.action')} onPress={deletion.ask} danger /> : null}
        </ListGroup>

        <View style={styles.about}>
          <PrivacyLink />
          <Text style={styles.version}>{t('settings.version', { version: APP_VERSION })}</Text>
        </View>
      </ScrollView>
      <ConfirmDialog
        visible={clearing}
        title={t('settings.clearTitle')}
        message={localCount === null ? t('settings.clearBodyUnknown') : t('settings.clearBody', { count: localCount })}
        confirmLabel={t('settings.clearConfirm')}
        onConfirm={clearHistory}
        onCancel={() => setClearing(false)}
      />
      {signOut.dialog}
      {deletion.dialog}
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  body: { flexGrow: 1, paddingHorizontal: GUTTER, paddingBottom: 16, gap: 18 },
  group: { gap: 8 },
  section: { color: colors.text2, fontSize: 13, fontWeight: '600' },
  about: { flexGrow: 1, justifyContent: 'flex-end' },
  version: { color: colors.text2, fontSize: 13, textAlign: 'center' },
});
