import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { storageService } from '../services/storage.service';
import { useUserStore } from '../stores/userStore';
import { useSignOutConfirm } from '../hooks/useSignOutConfirm';
import { useLanguage } from '../hooks/useLanguage';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { touchBox } from '../theme/touch';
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
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.section}>{t('settings.language')}</Text>
        <View style={styles.seg}>
          {(['en', 'es'] as const).map((l) => (
            <Pressable key={l} style={[styles.segItem, lang === l && styles.segOn]} onPress={() => void choose(l)} accessibilityRole="radio" accessibilityState={{ selected: lang === l }}>
              <Text style={[styles.segText, lang === l && { color: colors.text }]}>{t(`settings.languages.${l}`)}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>{t('settings.data')}</Text>
        <Pressable style={[styles.row, nothingToClear && styles.off]} accessibilityRole="button" disabled={nothingToClear} accessibilityState={{ disabled: nothingToClear }} onPress={() => setClearing(true)}>
          <Text style={styles.rowText}>{nothingToClear ? t('settings.noHistory') : t('settings.clearHistory')}</Text>
        </Pressable>
        <ConfirmDialog
          visible={clearing}
          title={t('settings.clearTitle')}
          message={localCount === null ? t('settings.clearBodyUnknown') : t('settings.clearBody', { count: localCount })}
          confirmLabel={t('settings.clearConfirm')}
          onConfirm={clearHistory}
          onCancel={() => setClearing(false)}
        />

        <Text style={styles.section}>{t('settings.session')}</Text>
        <Pressable style={[styles.row, !(session || isGuest) && styles.off]} onPress={signOut.ask} disabled={!(session || isGuest)} accessibilityRole="button">
          <Text style={[styles.rowText, { color: colors.redHi }]}>{session || isGuest ? t('settings.signOut') : t('settings.notSignedIn')}</Text>
        </Pressable>
        {signOut.dialog}
        {session ? (
          <Pressable style={styles.row} onPress={deletion.ask} accessibilityRole="button">
            <Text style={[styles.rowText, { color: colors.redHi }]}>{t('deleteAccount.action')}</Text>
          </Pressable>
        ) : null}
        {deletion.dialog}

        <PrivacyLink />

        <Text style={styles.version}>{t('settings.version', { version: APP_VERSION })}</Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
  section: { color: colors.text3, fontSize: 12, textTransform: 'uppercase', marginTop: 10 },
  seg: { flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: radii.md, padding: 4 },
  segItem: { ...touchBox, flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radii.sm },
  segOn: { backgroundColor: colors.cardHi },
  segText: { color: colors.text3, fontWeight: '600' },
  row: { ...touchBox, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 16 },
  off: { opacity: 0.5 },
  rowText: { color: colors.text, fontSize: 15 },
  version: { color: colors.text3, fontSize: 12, textAlign: 'center', marginTop: 20 },
});
