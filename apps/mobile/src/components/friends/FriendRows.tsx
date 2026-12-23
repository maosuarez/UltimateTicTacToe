import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { touchBox } from '../../theme/touch';
import { Icon } from '../ui/Icon';
import type { FriendEntry, FriendRequest } from '../../types/friends.types';

interface RequestProps {
  request: FriendRequest;
  onAccept: () => void;
  onDecline: () => void;
}

export const RequestRow: FC<RequestProps> = ({ request: r, onAccept, onDecline }) => {
  const { t } = useTranslation();
  return (
  <View style={styles.row}>
    <Avatar name={r.profile.username} size={36} />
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
    <Avatar name={r.profile.username} size={36} />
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
  onRemove: () => void;
}

export const FriendRow: FC<FriendProps> = ({ friend: f, onRemove }) => {
  const { t } = useTranslation();
  return (
  <View style={styles.row}>
    <Avatar name={f.profile.username} size={36} />
    <View style={{ flex: 1 }}>
      <Text style={styles.name} numberOfLines={1}>{f.profile.displayName || f.profile.username}</Text>
      <Text style={styles.meta}>{t('friends.rating', { rating: f.profile.rating })}</Text>
    </View>
    <Button kind="quiet" muted label={t('friends.remove')} accessibilityLabel={t('friends.removeName', { name: f.profile.username })} onPress={onRemove} />
  </View>
  );
};

const styles = StyleSheet.create({
  btnGhost: { ...touchBox, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12 },
  name: { color: colors.text, fontWeight: '600', fontSize: 16 },
  meta: { color: colors.text2, fontSize: 13, marginTop: 2 },
});
