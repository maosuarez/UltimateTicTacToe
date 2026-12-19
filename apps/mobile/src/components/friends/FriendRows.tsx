import type { FC } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { Avatar } from '../ui/Avatar';
import { touchBox } from '../../theme/touch';
import { Icon } from '../ui/Icon';
import type { FriendEntry, FriendRequest } from '../../types/friends.types';

interface RequestProps {
  request: FriendRequest;
  onAccept: () => void;
  onDecline: () => void;
}

export const RequestRow: FC<RequestProps> = ({ request: r, onAccept, onDecline }) => (
  <View style={styles.row}>
    <Avatar name={r.profile.username} size={36} />
    <Text style={[styles.name, { flex: 1 }]}>{r.profile.username}</Text>
    <Pressable style={styles.btn} accessibilityRole="button" accessibilityLabel={`Accept ${r.profile.username}`} onPress={onAccept}><Text style={styles.btnText}>Accept</Text></Pressable>
    <Pressable style={styles.btnGhost} accessibilityRole="button" accessibilityLabel={`Decline ${r.profile.username}`} onPress={onDecline}><Icon name="x" size={18} color={colors.text2} /></Pressable>
  </View>
);

interface FriendProps {
  friend: FriendEntry;
  onRemove: () => void;
}

export const FriendRow: FC<FriendProps> = ({ friend: f, onRemove }) => (
  <View style={styles.row}>
    <Avatar name={f.profile.username} size={36} />
    <View style={{ flex: 1 }}>
      <Text style={styles.name}>{f.profile.displayName || f.profile.username}</Text>
      <Text style={styles.meta}>Rating {f.profile.rating}</Text>
    </View>
    <Pressable style={styles.btnGhost} accessibilityRole="button" accessibilityLabel={`Remove ${f.profile.username}`} onPress={onRemove}><Text style={styles.ghostText}>Remove</Text></Pressable>
  </View>
);

const styles = StyleSheet.create({
  btn: { ...touchBox, backgroundColor: colors.blueFill, borderRadius: radii.sm, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
  btnGhost: { ...touchBox, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center' },
  ghostText: { color: colors.text2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12 },
  name: { color: colors.text, fontWeight: '600', fontSize: 15 },
  meta: { color: colors.text3, fontSize: 12, marginTop: 2 },
});
