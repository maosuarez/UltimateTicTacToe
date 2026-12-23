import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { touchBox } from '../../theme/touch';
import { Icon } from '../ui/Icon';
import { FriendStatus } from './FriendStatus';
import type { FriendEntry, FriendOnlineStatus, FriendRequest } from '../../types/friends.types';

interface RequestProps {
  request: FriendRequest;
  onAccept: () => void;
  onDecline: () => void;
}

export const RequestRow: FC<RequestProps> = ({ request: r, onAccept, onDecline }) => {
  const { t } = useTranslation();
  return (
  <View style={styles.row}>
    <Avatar name={r.profile.username} userId={r.profile.id} avatarUrl={r.profile.avatarUrl} size={36} />
    <Text style={[styles.name, { flex: 1 }]} numberOfLines={1}>{r.profile.username}</Text>
    <Button kind="secondary" label={t('friends.accept')} accessibilityLabel={t('friends.acceptName', { name: r.profile.username })} onPress={onAccept} />
    <Pressable style={styles.btnGhost} accessibilityRole="button" accessibilityLabel={t('friends.declineName', { name: r.profile.username })} onPress={onDecline}><Icon name="x" size={18} color={colors.text2} /></Pressable>
  </View>
  );
};

interface SentProps {
  request: FriendRequest;
  onCancel: () => void;
}

/** A request the user sent, pending until the other player answers. */
export const SentRow: FC<SentProps> = ({ request: r, onCancel }) => {
  const { t } = useTranslation();
  return (
  <View style={styles.row}>
    <Avatar name={r.profile.username} userId={r.profile.id} avatarUrl={r.profile.avatarUrl} size={36} />
    <View style={{ flex: 1 }}>
      <Text style={styles.name} numberOfLines={1}>{r.profile.username}</Text>
      <Text style={styles.meta}>{t('friends.pending')}</Text>
    </View>
    <Button kind="quiet" muted label={t('friends.cancelRequest')} accessibilityLabel={t('friends.cancelName', { name: r.profile.username })} onPress={onCancel} />
  </View>
  );
};

interface FriendProps {
  friend: FriendEntry;
  status: FriendOnlineStatus | null;
  onOpen: () => void;
}

/** Opens the friend; those online also say what for. */
export const FriendRow: FC<FriendProps> = ({ friend: f, status, onOpen }) => {
  const { t } = useTranslation();
  const name = f.profile.displayName || f.profile.username;
  const online = status === 'online';
  return (
  <View style={styles.row}>
    <Pressable style={({ pressed }) => [styles.friend, pressed && styles.pressed]} onPress={onOpen} accessibilityRole="button" accessibilityLabel={[name, t(`friends.status.${status ?? 'offline'}`), t('challenge.elo', { rating: f.profile.rating })].join(', ')}>
      <Avatar name={f.profile.username} userId={f.profile.id} avatarUrl={f.profile.avatarUrl} size={46} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        {status === 'online' || status === 'away' ? <FriendStatus status={status} /> : <Text style={styles.meta}>{t('challenge.elo', { rating: f.profile.rating })}</Text>}
      </View>
      {online ? null : <Icon name="chev-r" color={colors.text3} />}
    </Pressable>
    {online ? <Button icon="swords" label={t('challenge.challenge')} accessibilityLabel={t('challenge.challengeName', { name })} onPress={onOpen} style={styles.challenge} /> : null}
  </View>
  );
};

const styles = StyleSheet.create({
  btnGhost: { ...touchBox, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12 },
  friend: { ...touchBox, flex: 1, flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.7 },
  challenge: { minHeight: 48, paddingHorizontal: 12, borderRadius: radii.md },
  name: { color: colors.text, fontWeight: '600', fontSize: 16 },
  meta: { color: colors.text2, fontSize: 13, marginTop: 2 },
});
