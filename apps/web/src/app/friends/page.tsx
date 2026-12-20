'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { Icon, Avatar, LoadFailed, NoResults } from '@/components/ui';
import { useFriends } from '@/hooks/useFriends';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePlayerName } from '@/hooks/usePlayerName';
import { FriendRow } from '@/components/friends/FriendRow';
import { FriendsEmpty } from '@/components/friends/FriendsEmpty';
import { SuggestedList } from '@/components/friends/SuggestedList';
import { useFriendsStore } from '@/stores/friends.store';
import { searchFriends } from '@/utils/presence';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }): React.ReactElement {
  return (
    <div style={{ marginBottom: 18 }}>
      <div className="row" style={{ marginBottom: 8 }}>
        <div className="t-h3">{title}</div>
        <span className="chip" style={{ marginLeft: 8, fontSize: 11 }}>{count}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{children}</div>
    </div>
  );
}

export default function FriendsPage(): React.ReactElement {
  const { t } = useTranslation();
  const { session, configured, isGuest } = useAuthSession();
  const username = usePlayerName();
  const addRef = useRef<HTMLInputElement>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addInput, setAddInput] = useState('');
  const [search, setSearch] = useState('');
  const [sendError, setSendError] = useState<ErrorKey | null>(null);

  const {
    friends,
    requests,
    suggested,
    onlineCount,
    awayCount,
    offlineCount,
    loading,
    error,
    refresh,
    sendRequest,
    acceptRequest,
    rejectRequest,
    removeFriend,
  } = useFriends();

  useEffect(() => { if (showAdd) addRef.current?.focus(); }, [showAdd]);

  const filtered = useMemo(() => searchFriends(friends, search), [friends, search]);
  const setVisibleFriends = useFriendsStore((s) => s.setVisibleFriends);
  const visibleIds = filtered.map((f) => f.profile.id).join();
  useEffect(() => setVisibleFriends(visibleIds ? visibleIds.split(',') : []), [visibleIds, setVisibleFriends]);
  useEffect(() => () => setVisibleFriends([]), [setVisibleFriends]);

  if (configured && !session) {
    return (
      <main className="page">
        <h1 className="t-h1">{t('nav.friends')}</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>{t('friends.signInToSee')}</p>
        <Link href="/account" className="btn primary">{t('auth.signIn')}</Link>
      </main>
    );
  }

  const sections = [
    { title: t('friends.onlineNow'), status: 'online' },
    { title: t('friends.status.away'), status: 'away' },
    { title: t('friends.status.offline'), status: 'offline' },
    { title: t('friends.status.unknown'), status: null },
  ].map((s) => ({ ...s, entries: filtered.filter((f) => f.onlineStatus === s.status) }));

  const suggestedInMain = friends.length === 0 && suggested.length > 0 && !loading && !error;

  const handleSendRequest = async (): Promise<void> => {
    const username = addInput.trim();
    if (!username) return;
    setSendError(null);
    try {
      await sendRequest(username);
      setAddInput('');
      setShowAdd(false);
    } catch (err) {
      setSendError(errorKeyOf(err, { friends: true }));
    }
  };

  return (
    <div className="fade-in page-pad split" style={{ maxWidth: 1100, margin: '0 auto', gap: 20 }}>
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div className="row" style={{ marginBottom: 16, alignItems: 'flex-start' }}>
          <div>
            <Link href="/" className="btn ghost sm" style={{ marginBottom: 10 }}>
              <Icon name="arrow-l" size={14} /> {t('nav.home')}
            </Link>
            <h1 className="t-h1">{t('friends.title')}</h1>
          </div>
          <div className="spacer" />
          <button
            className="btn primary"
            style={{ alignSelf: 'flex-end', marginBottom: 2 }}
            onClick={() => { setShowAdd((v) => !v); setSendError(null); }}
          >
            <Icon name="plus" size={14} /> {t('friends.add')}
          </button>
        </div>

        {showAdd && (
          <div className="card" style={{ padding: 14, marginBottom: 14 }}>
            <div className="t-h3" style={{ marginBottom: 10 }}>{t('friends.add')}</div>
            <div className="row" style={{ gap: 8 }}>
              <input
                ref={addRef}
                className="input"
                placeholder={t('friends.usernamePlaceholder')}
                aria-label={t('auth.username')}
                value={addInput}
                onChange={(e) => setAddInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void handleSendRequest(); }}
                style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
              />
              <button className="btn primary sm" onClick={() => void handleSendRequest()}>
                <Icon name="send" size={13} /> {t('friends.sendRequest')}
              </button>
              <button className="btn ghost sm" aria-label={t('common.close')} onClick={() => { setShowAdd(false); setSendError(null); }}>
                <Icon name="x" size={13} />
              </button>
            </div>
            {sendError && <div className="t-cap" style={{ marginTop: 8, color: 'var(--danger-text)' }} role="alert">{t(sendError)}</div>}
          </div>
        )}

        <div className="row" style={{
          padding: '8px 12px', background: 'var(--surface-2)',
          border: '1px solid var(--border)', borderRadius: 8, gap: 8, marginBottom: 16,
        }}>
          <Icon name="search" size={14} style={{ color: 'var(--text-3)' }} />
          <input
            style={{ background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 13, width: '100%' }}
            placeholder={t('friends.searchPlaceholder')}
            aria-label={t('friends.searchLabel')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && <LoadFailed error={error} onRetry={refresh} compact={friends.length > 0} />}
        {loading && friends.length === 0 && <div className="t-cap" role="status" style={{ textAlign: 'center', padding: 32 }}>{t('common.loading')}</div>}

        {friends.length > 0 && (
          <>
            {sections.filter((s) => s.entries.length > 0).map((s) => (
              <Section key={s.title} title={s.title} count={s.entries.length}>
                {s.entries.map((f) => <FriendRow key={f.friendship.id} friend={f} onRemove={() => void removeFriend(f.friendship.id)} />)}
              </Section>
            ))}
            {filtered.length === 0 && <NoResults onClear={() => setSearch('')} />}
          </>
        )}
        {friends.length === 0 && !loading && !error && (
          <FriendsEmpty
            username={username}
            isGuest={isGuest}
            suggested={suggested}
            onAddFriend={() => { setShowAdd(true); setSendError(null); addRef.current?.focus(); }}
            onSendRequest={(name) => void sendRequest(name)}
          />
        )}

        {friends.length > 0 && (
          <div className="t-cap" style={{ color: 'var(--text-3)', marginTop: 16 }}>
            {t('friends.summary', { online: onlineCount, away: awayCount, offline: offlineCount, total: friends.length })}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card" style={{ padding: 16 }}>
          <div className="row" style={{ marginBottom: 12 }}>
            <div className="t-h3">{t('friends.requests')}</div>
            {requests.length > 0 && <span className="chip amber" style={{ marginLeft: 8 }}>{requests.length}</span>}
          </div>
          {requests.length === 0 ? (
            <div className="t-cap" style={{ color: 'var(--text-3)', fontSize: 13 }}>{t('friends.noRequests')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {requests.map((r, i) => (
                <div key={r.friendship.id} style={{
                  display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 10,
                  borderBottom: i < requests.length - 1 ? '1px solid var(--border)' : 'none',
                }}>
                  <div className="row" style={{ gap: 10 }}>
                    <Avatar name={r.profile.username} size={32} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="ellipsis" style={{ fontWeight: 600, fontSize: 13 }}>{r.profile.username}</div>
                      <div className="t-cap">ELO {r.profile.rating}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn primary sm" style={{ flex: 1 }} onClick={() => void acceptRequest(r.friendship.id)}>
                      <Icon name="check" size={12} /> {t('friends.accept')}
                    </button>
                    <button className="btn ghost sm" style={{ flex: 1 }} onClick={() => void rejectRequest(r.friendship.id)}>
                      <Icon name="x" size={12} /> {t('friends.decline')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {!suggestedInMain && (
          <div className="card" style={{ padding: 16 }}>
            <div className="t-h3" style={{ marginBottom: 12 }}>{t('friends.suggested')}</div>
            {suggested.length === 0 ? (
              <div className="t-cap" style={{ color: 'var(--text-3)', fontSize: 13 }}>{t('friends.noSuggestions')}</div>
            ) : (
              <SuggestedList suggested={suggested} onAdd={(name) => void sendRequest(name)} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
