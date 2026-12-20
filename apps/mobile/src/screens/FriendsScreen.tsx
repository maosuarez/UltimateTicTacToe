import { useRef, useState, type ComponentRef, type FC } from 'react';
import { View, Text, TextInput, Pressable, Share, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { FormScreen } from '../components/ui/FormScreen';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { touchBox, touchField } from '../theme/touch';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';
import { FriendRow, RequestRow } from '../components/friends/FriendRows';
import { errorMessageOf } from '../utils/errorMessage';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useMyUsername } from '../hooks/useMyUsername';

export const FriendsScreen: FC = () => {
  const session = useUserStore((s) => s.session);
  const uid = session?.userId ?? '';
  const [username, setUsername] = useState('');
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const [shareNote, setShareNote] = useState<string | undefined>();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const me = useMyUsername();
  const myName = me.status === 'ready' ? me.username : '';
  const friends = useAsyncData(() => supabaseService.friends.getFriends(uid), !!session, [uid]);
  const requests = useAsyncData(() => supabaseService.friends.getRequests(uid), !!session, [uid]);

  const act = async (fn: () => Promise<void>, ok: string): Promise<void> => {
    try { await fn(); setNotice({ text: ok, failed: false }); friends.reload(); requests.reload(); }
    catch (e) {
      console.warn('[friends] action failed:', e);
      setNotice({ text: errorMessageOf(e), failed: true });
    }
  };

  // One Retry covers both lists: when the server is down they fail together.
  const retryAll = (): void => { friends.retry(); if (requests.error) requests.retry(); };

  // Guests and accounts without a loaded username have nothing to share.
  const shareUsername = async (): Promise<void> => {
    try { await Share.share({ message: `Add me as a friend on Ultimate Tic Tac Toe: ${myName}` }); setShareNote(undefined); }
    catch { setShareNote(`Could not share. Your username is ${myName}.`); }
  };
  const emptyActions = [
    { label: 'Add friend', onPress: () => inputRef.current?.focus(), primary: true },
    ...(myName ? [{ label: 'Share my username', onPress: () => void shareUsername() }] : []),
  ];

  // Throws on failure so the dialog stays open and shows why.
  const removeFriend = async (): Promise<void> => {
    if (!removing) return;
    await supabaseService.friends.removeFriend(removing.id);
    setRemoving(null);
    setNotice({ text: 'Friend removed', failed: false });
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
      <ScreenHeader title="Friends" subtitle={friends.data ? `${friends.data.length} friends` : undefined} />
      <FormScreen contentStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
        <View style={styles.addRow}>
          <TextInput ref={inputRef} style={styles.input} placeholder="Add by username" placeholderTextColor={colors.text3} autoCapitalize="none" accessibilityLabel="Username to add" value={username} onChangeText={setUsername} />
          <Pressable style={[styles.btn, !username.trim() && { opacity: 0.5 }]} disabled={!username.trim()} accessibilityRole="button"
            onPress={() => void act(async () => { await supabaseService.friends.sendRequest(uid, username); setUsername(''); }, 'Request sent')}>
            <Text style={styles.btnText}>Add</Text>
          </Pressable>
        </View>
        {notice ? <Text style={[styles.notice, notice.failed && styles.noticeFailed]} accessibilityRole={notice.failed ? 'alert' : undefined}>{notice.text}</Text> : null}

        {requests.error && !friends.error ? <LoadFailed compact message={requests.error} onRetry={requests.retry} retrying={requests.loading} /> : null}
        {(requests.data ?? []).length > 0 && <Text style={styles.section}>Requests</Text>}
        {(requests.data ?? []).map((r) => (
          <RequestRow key={r.friendship.id} request={r}
            onAccept={() => void act(() => supabaseService.friends.acceptRequest(r.friendship.id), 'Friend added')}
            onDecline={() => void act(() => supabaseService.friends.rejectRequest(r.friendship.id), 'Request declined')} />
        ))}

        <Text style={styles.section}>All friends</Text>
        {friends.error ? <LoadFailed compact={friends.data !== null} message={friends.error} onRetry={retryAll} retrying={friends.loading || requests.loading} /> : null}
        {friends.data === null ? (
          friends.loading ? <EmptyState title="Loading…" loading /> : null
        ) : friends.data.length === 0 ? (
          friends.error ? null : <EmptyState kind="friends" title="Every X needs an O" body="Add a friend to see when they are online and challenge them." actions={emptyActions} note={shareNote} />
        ) : friends.data.map((f) => (
          <FriendRow key={f.friendship.id} friend={f} onRemove={() => setRemoving({ id: f.friendship.id, name: f.profile.displayName || f.profile.username })} />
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
  notice: { color: colors.text2, fontSize: 12 },
  noticeFailed: { color: colors.redHi },
  section: { color: colors.text3, fontSize: 12, textTransform: 'uppercase', marginTop: 8 },
});
