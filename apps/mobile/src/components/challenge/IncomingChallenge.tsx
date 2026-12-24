import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useChallengeStore } from '../../stores/challenge.store';
import { useLiveMatchStore } from '../../stores/liveMatch.store';
import { useNetworkStore } from '../../stores/network.store';
import { useGameStore } from '../../stores/gameStore';
import { useChallengeLabel } from '../../hooks/useChallengeLabel';
import { GUTTER } from '../../theme/layout';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';

interface Props {
  /** The screen on show has a match on this phone. */
  inMatch: boolean;
  /** The room is ready to be joined. */
  onAccepted: () => void;
}

/** A friend asks for a match: over any screen, but never over a match or another room. */
export const IncomingChallenge: FC<Props> = ({ inMatch, onAccepted }) => {
  const { t } = useTranslation();
  const label = useChallengeLabel();
  const { incoming, accepting, acceptError, accept, decline } = useChallengeStore();
  // My own challenge also has a room, but it may be left for this one.
  const waiting = useChallengeStore((s) => s.outgoing !== null);
  const inRoom = useNetworkStore((s) => s.roomCode !== null);
  const elsewhere = useLiveMatchStore((s) => s.elsewhere !== null);
  const ended = useGameStore((s) => s.gameWinner !== null);
  if (incoming === null || inMatch || elsewhere || (inRoom && !waiting && !ended)) return null;

  const { from, rating, baseSeconds } = incoming;
  const answer = async (): Promise<void> => { if (await accept()) onAccepted(); };
  const gone = acceptError === 'gone';
  return (
    <View style={styles.place} pointerEvents="box-none">
      <View style={styles.card} accessibilityRole="alert" accessibilityLiveRegion="assertive">
        <View style={styles.who}>
          <Avatar name={from.name} userId={from.id} avatarUrl={from.avatarUrl} size={50} />
          <View style={styles.text}>
            <Text style={styles.title}>{t('challenge.from', { name: from.name })}</Text>
            <Text style={styles.meta}>{label(baseSeconds)}</Text>
            <Text style={styles.meta}>{t('challenge.elo', { rating })}</Text>
          </View>
        </View>
        {acceptError ? <Text style={styles.error}>{t(gone ? 'challenge.gone' : 'challenge.acceptFailed')}</Text> : null}
        <View style={styles.actions}>
          <Button kind="secondary" label={t(gone ? 'common.close' : 'challenge.notNow')} disabled={accepting} onPress={decline} style={styles.button} />
          {gone ? null : <Button label={t('challenge.accept')} busy={accepting} onPress={() => void answer()} style={styles.button} />}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  place: { position: 'absolute', top: 8, left: 0, right: 0, paddingHorizontal: GUTTER - 6, zIndex: 10, elevation: 10 },
  card: { backgroundColor: '#1A2538', borderWidth: 1, borderColor: colors.blue, borderRadius: radii.xl, padding: 14, gap: 12, boxShadow: '0 12px 32px rgba(0,0,0,0.6)' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  meta: { color: colors.text2, fontSize: 14 },
  error: { color: colors.redHi, fontSize: 14 },
  actions: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, minHeight: 48 },
});
