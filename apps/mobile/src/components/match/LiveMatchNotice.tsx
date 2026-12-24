import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useLiveMatchStore } from '../../stores/liveMatch.store';
import { useUserStore } from '../../stores/userStore';
import { continueActiveMatch } from '../../hooks/useResumeActiveMatch';
import { GUTTER } from '../../theme/layout';
import { errorKeyOf, type ErrorKey } from '../../utils/errorMessage';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface Props {
  /** The match is on this phone now. */
  onContinued: () => void;
}

/** The account is playing on another device: says so on every screen, and again when trying to start another match. */
export const LiveMatchNotice: FC<Props> = ({ onContinued }) => {
  const { t } = useTranslation();
  const { elsewhere, asking, closeDialog } = useLiveMatchStore();
  const myUserId = useUserStore((s) => s.session?.userId);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  if (elsewhere === null) return null;

  const name = elsewhere.playerXId === myUserId ? elsewhere.playerOName : elsewhere.playerXName;
  const continueHere = async (): Promise<void> => {
    setOpening(true);
    setError(null);
    try {
      await continueActiveMatch(onContinued);
    } catch (err) {
      console.warn('[liveMatch] could not continue here:', err);
      setError(errorKeyOf(err));
    }
    setOpening(false);
  };

  return (
    <View style={styles.card} testID="live-match">
      <View style={styles.text} accessibilityLiveRegion="polite">
        <Text style={styles.title}>{t('liveMatch.title')}</Text>
        <Text style={styles.body}>{t('liveMatch.body', { name })}</Text>
        {error ? <Text style={styles.error} accessibilityRole="alert">{t(error)}</Text> : null}
      </View>
      <Button label={t('liveMatch.continue')} busy={opening} onPress={() => void continueHere()} />
      <ConfirmDialog
        visible={asking}
        title={t('liveMatch.blockedTitle')}
        message={t('liveMatch.blockedBody', { name })}
        confirmLabel={t('liveMatch.continue')}
        destructive={false}
        onConfirm={async () => { await continueActiveMatch(onContinued); }}
        onCancel={closeDialog}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: GUTTER, marginTop: 8, padding: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.blue, borderRadius: radii.lg },
  text: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  body: { color: colors.text2, fontSize: 13 },
  error: { color: colors.redHi, fontSize: 13 },
});
