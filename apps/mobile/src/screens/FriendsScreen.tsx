import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { Avatar } from '../components/ui/Avatar';
import { FormScreen } from '../components/ui/FormScreen';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { touchBox, touchField } from '../theme/touch';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export const FriendsScreen: FC = () => {
  const session = useUserStore((s) => s.session);
  const uid = session?.userId ?? '';
  const [username, setUsername] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const friends = useAsyncData(() => supabaseService.friends.getFriends(uid), !!session, [uid]);
  const requests = useAsyncData(() => supabaseService.friends.getRequests(uid), !!session, [uid]);

  const act = async (fn: () => Promise<void>, ok: string): Promise<void> => {
    try { await fn(); setNotice(ok); friends.reload(); requests.reload(); }
    catch (e) { setNotice((e as { message?: string })?.message ?? 'Something went wrong'); }
  };

  // Throws on failure so the dialog stays open and shows why.
  const removeFriend = async (): Promise<void> => {
    if (!removing) return;
    await supabaseService.friends.removeFriend(removing.id);
    setRemoving(null);
    setNotice('Friend removed');
    friends.reload();
  };

  if (!session) {
    return (
      <View style={styles.page}>
        <ScreenHeader title="Friends" />
        <EmptyState title="Sign in to add friends" body="Friends need an account." />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <ScreenHeader title="Friends" subtitle={`${friends.data?.length ?? 0} friends`} />
      <FormScreen contentStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
        <View style={styles.addRow}>
          <TextInput style={styles.input} placeholder="Add by username" placeholderTextColor={colors.text3} autoCapitalize="none" accessibilityLabel="Username to add" value={username} onChangeText={setUsername} />
          <Pressable style={[styles.btn, !username.trim() && { opacity: 0.5 }]} disabled={!username.trim()} accessibilityRole="button"
            onPress={() => void act(async () => { await supabaseService.friends.sendRequest(uid, username); setUsername(''); }, 'Request sent')}>
            <Text style={styles.btnText}>Add</Text>
          </Pressable>
        </View>
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        {(requests.data ?? []).length > 0 && <Text style={styles.section}>Requests</Text>}
        {(requests.data ?? []).map((r) => (
          <View key={r.friendship.id} style={styles.row}>
            <Avatar name={r.profile.username} size={36} />
            <Text style={[styles.name, { flex: 1 }]}>{r.profile.username}</Text>
            <Pressable style={styles.btn} accessibilityRole="button" accessibilityLabel={`Accept ${r.profile.username}`} onPress={() => void act(() => supabaseService.friends.acceptRequest(r.friendship.id), 'Friend added')}><Text style={styles.btnText}>Accept</Text></Pressable>
            <Pressable style={styles.btnGhost} accessibilityRole="button" accessibilityLabel={`Decline ${r.profile.username}`} onPress={() => void act(() => supabaseService.friends.rejectRequest(r.friendship.id), 'Request declined')}><Text style={styles.ghostText}>✕</Text></Pressable>
          </View>
        ))}

        <Text style={styles.section}>All friends</Text>
        {friends.loading ? <EmptyState title="Loading…" loading /> : (friends.data ?? []).length === 0 ? (
          <EmptyState title="No friends yet" body="Add someone by username above." />
        ) : (friends.data ?? []).map((f) => (
          <View key={f.friendship.id} style={styles.row}>
            <Avatar name={f.profile.username} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{f.profile.displayName || f.profile.username}</Text>
              <Text style={styles.meta}>Rating {f.profile.rating}</Text>
            </View>
            <Pressable style={styles.btnGhost} accessibilityRole="button" accessibilityLabel={`Remove ${f.profile.username}`} onPress={() => setRemoving({ id: f.friendship.id, name: f.profile.displayName || f.profile.username })}><Text style={styles.ghostText}>Remove</Text></Pressable>
          </View>
        ))}
      </FormScreen>
      <ConfirmDialog
        visible={removing !== null}
        title={`Remove ${removing?.name ?? 'friend'}?`}
        message="They will be removed from your friends list. You can send a new request later."
        confirmLabel="Remove"
        onConfirm={removeFriend}
        onCancel={() => setRemoving(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  addRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, color: colors.text, paddingHorizontal: 12, paddingVertical: 10, ...touchField },
  btn: { ...touchBox, backgroundColor: colors.blueFill, borderRadius: radii.sm, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
  btnGhost: { ...touchBox, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center' },
  ghostText: { color: colors.text2 },
  notice: { color: colors.text2, fontSize: 12 },
  section: { color: colors.text3, fontSize: 12, textTransform: 'uppercase', marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12 },
  name: { color: colors.text, fontWeight: '600', fontSize: 15 },
  meta: { color: colors.text3, fontSize: 12, marginTop: 2 },
});
