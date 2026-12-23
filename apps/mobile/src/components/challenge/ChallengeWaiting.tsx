import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { OutgoingPhase } from '@ultimate-tricki/game-core';
import { useChallengeStore } from '../../stores/challenge.store';
import { useChallengeLabel } from '../../hooks/useChallengeLabel';
import { useSecondsLeft } from '../../hooks/useSecondsLeft';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { FormScreen } from '../ui/FormScreen';
import { ScreenHeader } from '../ui/ScreenHeader';

const OVER: Partial<Record<OutgoingPhase, string>> = {
  declined: 'challenge.declined', expired: 'challenge.expired', tooSoon: 'challenge.tooSoon', failed: 'challenge.failed',
};

/** From the challenge until the match: waiting for the friend, or entering the room they opened. */
export const ChallengeWaiting: FC<{ onLeave: () => void }> = ({ onLeave }) => {
  const { t } = useTranslation();
  const label = useChallengeLabel();
  const outgoing = useChallengeStore((s) => s.outgoing);
  const seconds = useSecondsLeft(outgoing?.phase === 'waiting' ? outgoing.expiresAt : null);
  const over = outgoing ? OVER[outgoing.phase] : undefined;
  const { friend } = outgoing ?? {};
  return (
    <FormScreen
      header={<ScreenHeader title={t('challenge.title')} onBack={onLeave} backLabel={t('challenge.back')} />}
      footer={<Button kind={over ? 'primary' : 'secondary'} label={t(over ? 'challenge.back' : 'common.cancel')} onPress={onLeave} />}
    >
      {outgoing && friend && outgoing.phase !== 'accepted' ? (
        <View style={styles.body}>
          <Avatar name={friend.name} userId={friend.id} avatarUrl={friend.avatarUrl} size={112} />
          <Text style={styles.title} accessibilityRole={over ? 'alert' : 'header'} accessibilityLiveRegion="polite">{t(over ?? 'challenge.waiting', { name: friend.name })}</Text>
          <Text style={styles.meta}>{label(outgoing.baseSeconds)}</Text>
          {over ? null : <Text style={styles.time}>{outgoing.phase === 'waiting' ? t('challenge.timeLeft', { count: seconds }) : t('challenge.sending')}</Text>}
        </View>
      ) : <EmptyState title={t('challenge.entering')} loading />}
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 14 },
  meta: { color: colors.text2, fontSize: 15 },
  time: { color: colors.text2, fontSize: 15, marginTop: 8, fontVariant: ['tabular-nums'] },
});
