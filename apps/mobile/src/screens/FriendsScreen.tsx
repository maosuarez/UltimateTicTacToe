import { useRef, useState, type ComponentRef, type FC } from 'react';
import { useTranslation } from 'react-i18next';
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
import { errorKeyOf } from '../utils/errorMessage';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useMyUsername } from '../hooks/useMyUsername';

export const FriendsScreen: FC = () => {
  const { t } = useTranslation();
  const session = useUserStore((s) => s.session);
  const uid = session?.userId ?? '';
  const [username, setUsername] = useState('');
  const [notice, setNotice] = useState<{ key: string; name?: string; failed: boolean } | null>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const [shareNote, setShareNote] = useState<string | undefined>();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const me = useMyUsername();
  const myName = me.status === 'ready' ? me.username : '';
  const friends = useAsyncData(() => supabaseService.friends.getFriends(uid), !!session, [uid]);
  const requests = useAsyncData(() => supabaseService.friends.getRequests(uid), !!session, [uid]);

  // `ok` is the key of the success message; a failure shows the key its error maps to.
  const act = async (fn: () => Promise<void>, ok: string): Promise<void> => {
    try { await fn(); setNotice({ key: ok, failed: false }); friends.reload(); requests.reload(); }
    catch (e) {
      console.warn('[friends] action failed:', e);
      setNotice({ key: errorKeyOf(e, { friends: true }), name: username.trim(), failed: true });
    }
  };

  // One Retry covers both lists: when the server is down they fail together.
  const retryAll = (): void => { friends.retry(); if (requests.error) requests.retry(); };

  // Guests and accounts without a loaded username have nothing to share.
  const shareUsername = async (): Promise<void> => {
    try { await Share.share({ message: t('friends.shareMessage', { name: myName }) }); setShareNote(undefined); }
    catch { setShareNote(t('friends.shareFailed', { name: myName })); }
  };
  const emptyActions = [
    { label: t('friends.addFriend'), onPress: () => inputRef.current?.focus(), primary: true },
    ...(myName ? [{ label: t('friends.shareUsername'), onPress: () => void shareUsername() }] : []),
  ];

  // Throws on failure so the dialog stays open and shows why.
  const removeFriend = async (): Promise<void> => {
    if (!removing) return;
    await supabaseService.friends.removeFriend(removing.id);
    setRemoving(null);
    setNotice({ key: 'friends.friendRemoved', failed: false });
    friends.reload();
  };

  if (!session) {
    return (
      <View style={styles.page}>
        <ScreenHeader title={t('friends.title')} />
        <EmptyState title={t('friends.signInTitle')} body={t('friends.signInBody')} />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('friends.title')} subtitle={friends.data ? t('friends.count', { count: friends.data.length }) : undefined} />
      <FormScreen contentStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
        <View style={styles.addRow}>
          <TextInput ref={inputRef} style={styles.input} placeholder={t('friends.addPlaceholder')} placeholderTextColor={colors.text3} autoCapitalize="none" accessibilityLabel={t('friends.addLabel')} value={username} onChangeText={setUsername} />
          <Pressable style={[styles.btn, !username.trim() && { opacity: 0.5 }]} disabled={!username.trim()} accessibilityRole="button"
            onPress={() => void act(async () => { await supabaseService.friends.sendRequest(uid, username); setUsername(''); }, 'friends.requestSent')}>
            <Text style={styles.btnText}>{t('friends.add')}</Text>
          </Pressable>
        </View>
        {notice ? <Text style={[styles.notice, notice.failed && styles.noticeFailed]} accessibilityRole={notice.failed ? 'alert' : undefined}>{t(notice.key, { name: notice.name })}</Text> : null}

        {requests.error && !friends.error ? <LoadFailed compact message={t(requests.error)} onRetry={requests.retry} retrying={requests.loading} /> : null}
        {(requests.data ?? []).length > 0 && <Text style={styles.section}>{t('friends.requests')}</Text>}
        {(requests.data ?? []).map((r) => (
          <RequestRow key={r.friendship.id} request={r}
            onAccept={() => void act(() => supabaseService.friends.acceptRequest(r.friendship.id), 'friends.friendAdded')}
            onDecline={() => void act(() => supabaseService.friends.rejectRequest(r.friendship.id), 'friends.requestDeclined')} />
        ))}

        <Text style={styles.section}>{t('friends.all')}</Text>
        {friends.error ? <LoadFailed compact={friends.data !== null} message={t(friends.error)} onRetry={retryAll} retrying={friends.loading || requests.loading} /> : null}
        {friends.data === null ? (
          friends.loading ? <EmptyState title={t('common.loading')} loading /> : null
        ) : friends.data.length === 0 ? (
          friends.error ? null : <EmptyState kind="friends" title={t('friends.emptyTitle')} body={t('friends.emptyBody')} actions={emptyActions} note={shareNote} />
        ) : friends.data.map((f) => (
          <FriendRow key={f.friendship.id} friend={f} onRemove={() => setRemoving({ id: f.friendship.id, name: f.profile.displayName || f.profile.username })} />
        ))}
      </FormScreen>
      <ConfirmDialog
        visible={removing !== null}
        title={t('friends.removeTitle', { name: removing?.name ?? t('friends.friendFallback') })}
        message={t('friends.removeBody')}
        confirmLabel={t('friends.remove')}
        onConfirm={removeFriend}
        onCancel={() => setRemoving(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  addRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minWidth: 0, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, color: colors.text, paddingHorizontal: 12, paddingVertical: 10, ...touchField },
  btn: { ...touchBox, backgroundColor: colors.blueFill, borderRadius: radii.sm, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
  notice: { color: colors.text2, fontSize: 12 },
  noticeFailed: { color: colors.redHi },
  section: { color: colors.text3, fontSize: 12, textTransform: 'uppercase', marginTop: 8 },
});
