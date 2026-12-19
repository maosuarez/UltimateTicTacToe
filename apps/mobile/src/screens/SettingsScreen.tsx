import { useEffect, useState, type FC } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { storageService, type LanguagePreference } from '../services/storage.service';
import { useUserStore } from '../stores/userStore';
import { useSignOutConfirm } from '../hooks/useSignOutConfirm';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { touchBox } from '../theme/touch';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { APP_VERSION } from '../utils/appVersion';

interface Props { onBack: () => void }

export const SettingsScreen: FC<Props> = ({ onBack }) => {
  const { session, isGuest } = useUserStore();
  const signOut = useSignOutConfirm();
  const [lang, setLang] = useState<LanguagePreference>('en');
  // null until counted (or if it can't be): the question then just doesn't give a number.
  const [localCount, setLocalCount] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => { void storageService.getLanguagePreference().then((l) => l && setLang(l)); }, []);
  useEffect(() => { void storageService.getMatchHistory().then((h) => setLocalCount(h.length)).catch(() => {}); }, []);

  const clearHistory = async (): Promise<void> => {
    await storageService.clearMatchHistory();
    setLocalCount(0);
    setClearing(false);
  };
  const nothingToClear = localCount === 0;

  const pickLang = (l: LanguagePreference): void => { setLang(l); void storageService.setLanguagePreference(l); };

  return (
    <View style={styles.page}>
      <ScreenHeader title="Settings" onBack={onBack} />
      <View style={styles.body}>
        <Text style={styles.section}>Language</Text>
        <View style={styles.seg}>
          {(['en', 'es'] as const).map((l) => (
            <Pressable key={l} style={[styles.segItem, lang === l && styles.segOn]} onPress={() => pickLang(l)} accessibilityRole="radio" accessibilityState={{ selected: lang === l }}>
              <Text style={[styles.segText, lang === l && { color: colors.text }]}>{l === 'en' ? 'English' : 'Español'}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>Data</Text>
        <Pressable style={[styles.row, nothingToClear && styles.off]} accessibilityRole="button" disabled={nothingToClear} accessibilityState={{ disabled: nothingToClear }} onPress={() => setClearing(true)}>
          <Text style={styles.rowText}>{nothingToClear ? 'No local match history' : 'Clear local match history'}</Text>
        </Pressable>
        <ConfirmDialog
          visible={clearing}
          title="Clear local match history?"
          message={`This deletes ${localCount === null ? 'the matches' : localCount === 1 ? 'the 1 match' : `the ${localCount} matches`} saved on this device. Matches saved to your account are kept.`}
          confirmLabel="Clear history"
          onConfirm={clearHistory}
          onCancel={() => setClearing(false)}
        />

        <Text style={styles.section}>Session</Text>
        <Pressable style={[styles.row, !(session || isGuest) && styles.off]} onPress={signOut.ask} disabled={!(session || isGuest)} accessibilityRole="button">
          <Text style={[styles.rowText, { color: colors.redHi }]}>{session || isGuest ? 'Sign out' : 'Not signed in'}</Text>
        </Pressable>
        {signOut.dialog}

        <Text style={styles.version}>Ultimate Tic Tac Toe · v{APP_VERSION}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: 16, gap: 10 },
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
