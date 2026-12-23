import { useRef, useState, type ComponentRef, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Share, StyleSheet, type TextInput } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import type { Screen } from '../types/navigation.types';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { FormScreen } from '../components/ui/FormScreen';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { GUTTER } from '../theme/layout';
import { MIN_TOUCH } from '../theme/touch';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';
import { FriendRow, RequestRow, SentRow } from '../components/friends/FriendRows';
import { errorKeyOf } from '../utils/errorMessage';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useMyUsername } from '../hooks/useMyUsername';

interface Props { onNavigate: (screen: Screen) => void }

export const FriendsScreen: FC<Props> = ({ onNavigate }) => {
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
  const sent = useAsyncData(() => supabaseService.friends.getSentRequests(uid), !!session, [uid]);

  // `ok` is the key of the success message; a failure shows the key its error maps to.
  const act = async (fn: () => Promise<void>, ok: string): Promise<void> => {
    try { await fn(); setNotice({ key: ok, failed: false }); }
    catch (e) {
      console.warn('[friends] action failed:', e);
      setNotice({ key: errorKeyOf(e, { friends: true }), name: username.trim(), failed: true });
    }
    // After a failure too: "already sent" means these lists are old.
    friends.reload(); requests.reload(); sent.reload();
  };

  const add = (): void => {
    const wanted = username.trim().toLowerCase();
    if (!wanted) return;
    // Asking someone who already asked is a yes, not a second request in the other direction.
    const received = requests.data?.find((r) => r.profile.username.toLowerCase() === wanted);
    if (received) void act(async () => { await supabaseService.friends.acceptRequest(received.friendship.id); setUsername(''); }, 'friends.friendAdded');
    else void act(async () => { await supabaseService.friends.sendRequest(uid, username); setUsername(''); }, 'friends.requestSent');
  };
  // One Retry covers every list: when the server is down they fail together.
  const pendingError = requests.error ?? sent.error;
  const retryPending = (): void => { if (requests.error) requests.retry(); if (sent.error) sent.retry(); };
  const retryAll = (): void => { friends.retry(); retryPending(); };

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
        <EmptyState title={t('friends.signInTitle')} body={t('friends.signInBody')} actions={[{ label: t('account.signIn'), onPress: () => onNavigate('account'), primary: true }]} />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <FormScreen
        contentStyle={styles.content}
        header={
          <>
            <ScreenHeader title={t('friends.title')} subtitle={friends.data ? t('friends.count', { count: friends.data.length }) : undefined} />
            <View style={styles.add}>
              <View style={styles.addRow}>
                <Field ref={inputRef} hideLabel label={t('friends.addLabel')} placeholder={t('friends.addPlaceholder')} autoCapitalize="none" autoCorrect={false} value={username} onChangeText={setUsername} onSubmitEditing={add} />
                <Button label={t('friends.add')} disabled={!username.trim()} onPress={add} style={styles.addButton} />
              </View>
              {notice ? <Text style={[styles.notice, notice.failed && styles.noticeFailed]} accessibilityRole={notice.failed ? 'alert' : undefined} accessibilityLiveRegion="polite">{t(notice.key, { name: notice.name })}</Text> : null}
            </View>
          </>
        }
      >
        {pendingError && !friends.error ? <LoadFailed compact message={t(pendingError)} onRetry={retryPending} retrying={requests.loading || sent.loading} /> : null}
        {(requests.data ?? []).length > 0 && <Text style={styles.section} accessibilityRole="header">{t('friends.requests')}</Text>}
        {(requests.data ?? []).map((r) => (
          <RequestRow key={r.friendship.id} request={r}
            onAccept={() => void act(() => supabaseService.friends.acceptRequest(r.friendship.id), 'friends.friendAdded')}
            onDecline={() => void act(() => supabaseService.friends.rejectRequest(r.friendship.id), 'friends.requestDeclined')} />
        ))}

        {(sent.data ?? []).length > 0 && <Text style={styles.section} accessibilityRole="header">{t('friends.sent')}</Text>}
        {(sent.data ?? []).map((r) => (
          <SentRow key={r.friendship.id} request={r}
            onCancel={() => void act(() => supabaseService.friends.cancelRequest(r.friendship.id), 'friends.requestCanceled')} />
        ))}

        {(requests.data ?? []).length + (sent.data ?? []).length > 0 && <Text style={styles.section} accessibilityRole="header">{t('friends.all')}</Text>}
        {friends.error ? <LoadFailed compact={friends.data !== null} message={t(friends.error)} onRetry={retryAll} retrying={friends.loading || requests.loading || sent.loading} /> : null}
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
  content: { paddingHorizontal: GUTTER, paddingBottom: 16, gap: 8 },
  add: { gap: 6, paddingHorizontal: GUTTER, paddingBottom: 12 },
  addRow: { flexDirection: 'row', gap: 8 },
  addButton: { minHeight: MIN_TOUCH, borderRadius: radii.md },
  notice: { color: colors.text2, fontSize: 14 },
  noticeFailed: { color: colors.redHi },
  section: { color: colors.text2, fontSize: 13, fontWeight: '600', marginTop: 4 },
});
