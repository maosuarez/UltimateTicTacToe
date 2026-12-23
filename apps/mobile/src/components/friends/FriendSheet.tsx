import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CHALLENGE_MINUTES, CHALLENGE_SPEEDS, type ChallengeSpeed } from '@ultimate-tricki/game-core';
import { colors, radii } from '@ultimate-tricki/ui';
import type { FriendEntry, FriendOnlineStatus } from '../../types/friends.types';
import { supabaseService } from '../../services/supabase.service';
import { useAsyncData } from '../../hooks/useAsyncData';
import { OptionCards } from '../home/OptionCards';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { ListRow } from '../ui/ListGroup';
import { Sheet } from '../ui/Sheet';
import { FriendStatus } from './FriendStatus';

interface Props {
  friend: FriendEntry;
  status: FriendOnlineStatus | null;
  userId: string;
  onChallenge: (minutes: number) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** One friend: how they are doing, the matches between both, and what can be done from here. */
export const FriendSheet: FC<Props> = ({ friend, status, userId, onChallenge, onRemove, onClose }) => {
  const { t } = useTranslation();
  const [speed, setSpeed] = useState<ChallengeSpeed>('blitz');
  const { height } = useWindowDimensions();
  const { profile } = friend;
  const name = profile.displayName || profile.username;
  const entry = useAsyncData(() => supabaseService.stats.getRankingEntry(profile.id), true, [profile.id]).data;
  const record = useAsyncData(() => supabaseService.stats.getHeadToHead(userId, profile.id), true, [userId, profile.id]).data;
  const facts = [
    { key: 'won', value: record?.won, label: t('friends.youWon'), color: colors.blueHi },
    { key: 'drawn', value: record?.drawn, label: t('friends.draws'), color: colors.text },
    { key: 'lost', value: record?.lost, label: t('friends.theyWon', { name }), color: colors.redHi },
  ];
  return (
    <Sheet visible title={t('friends.friend')} onClose={onClose}>
      {/* Scrolls with large text on a small phone. */}
      <ScrollView style={{ maxHeight: height - 110 }} contentContainerStyle={styles.body} alwaysBounceVertical={false}>
      <View style={styles.who}>
        <Avatar name={name} userId={profile.id} avatarUrl={profile.avatarUrl} size={92} />
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <View style={styles.line}>
          <FriendStatus status={status} />
          <Text style={styles.meta}>{` · ${t('challenge.elo', { rating: entry?.profile.rating ?? profile.rating })}${entry ? ` · #${entry.rank}` : ''}`}</Text>
        </View>
      </View>
      <View style={styles.record}>
        {facts.map((f) => (
          <View key={f.key} style={styles.fact} accessible accessibilityLabel={`${f.label}: ${f.value ?? '—'}`}>
            <Text style={[styles.value, { color: f.color }]} maxFontSizeMultiplier={1.3}>{f.value ?? '—'}</Text>
            <Text style={styles.label} numberOfLines={2}>{f.label}</Text>
          </View>
        ))}
      </View>
      {status === 'online' ? (
        <>
          <Text style={styles.label}>{t('challenge.time')}</Text>
          <OptionCards
            label={t('challenge.time')}
            value={speed}
            onChange={setSpeed}
            rows={false}
            options={CHALLENGE_SPEEDS.map((s) => ({
              value: s,
              lead: <Text style={styles.minutes} maxFontSizeMultiplier={1.3}>{t('challenge.minutes', { count: CHALLENGE_MINUTES[s] })}</Text>,
              title: t(`challenge.speeds.${s}`),
              body: t('challenge.minutes', { count: CHALLENGE_MINUTES[s] }),
            }))}
          />
          <Button icon="swords" label={t('challenge.challengeName', { name })} onPress={() => onChallenge(CHALLENGE_MINUTES[speed])} style={styles.main} />
        </>
      ) : <Text style={styles.hint}>{t('challenge.onlyOnline')}</Text>}
      <ListRow icon="trash" danger label={t('friends.removeFriend')} onPress={onRemove} />
      </ScrollView>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  body: { gap: 10 },
  who: { alignItems: 'center', gap: 4 },
  name: { color: colors.text, fontSize: 24, fontWeight: '700', marginTop: 8 },
  line: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' },
  meta: { color: colors.text2, fontSize: 14 },
  record: { flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, paddingVertical: 12, marginVertical: 4 },
  fact: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  value: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  label: { color: colors.text2, fontSize: 13, textAlign: 'center' },
  minutes: { color: colors.text, fontSize: 18, fontWeight: '700' },
  main: { marginTop: 4 },
  hint: { color: colors.text2, fontSize: 14, textAlign: 'center', paddingVertical: 8 },
});
