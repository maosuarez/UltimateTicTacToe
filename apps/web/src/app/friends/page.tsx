'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { Icon, Avatar } from '@/components/ui';
import { useFriends } from '@/hooks/useFriends';
import { useAuthSession } from '@/hooks/useAuthSession';
import { FriendRow } from '@/components/friends/FriendRow';
import { useFriendsStore } from '@/stores/friends.store';
import { searchFriends } from '@/utils/presence';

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
  const { session, configured } = useAuthSession();
  const [showAdd, setShowAdd] = useState(false);
  const [addInput, setAddInput] = useState('');
  const [search, setSearch] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);

  const {
    friends,
    requests,
    suggested,
    onlineCount,
    awayCount,
    offlineCount,
    loading,
    error,
    sendRequest,
    acceptRequest,
    rejectRequest,
    removeFriend,
  } = useFriends();

  const filtered = useMemo(() => searchFriends(friends, search), [friends, search]);
  const setVisibleFriends = useFriendsStore((s) => s.setVisibleFriends);
  const visibleIds = filtered.map((f) => f.profile.id).join();
  useEffect(() => setVisibleFriends(visibleIds ? visibleIds.split(',') : []), [visibleIds, setVisibleFriends]);
  useEffect(() => () => setVisibleFriends([]), [setVisibleFriends]);

  if (configured && !session) {
    return (
      <main className="page">
        <h1 className="t-h1">Friends</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>Sign in to see your friends.</p>
        <Link href="/account" className="btn primary" style={{ textDecoration: 'none' }}>Sign in</Link>
      </main>
    );
  }

  const sections = [
    { title: t('friends.onlineNow'), status: 'online' },
    { title: t('friends.status.away'), status: 'away' },
    { title: t('friends.status.offline'), status: 'offline' },
    { title: t('friends.status.unknown'), status: null },
  ].map((s) => ({ ...s, entries: filtered.filter((f) => f.onlineStatus === s.status) }));

  const handleSendRequest = async (): Promise<void> => {
    const username = addInput.trim();
    if (!username) return;
    setSendError(null);
    try {
      await sendRequest(username);
      setAddInput('');
      setShowAdd(false);
    } catch (err) {
      const msg = err !== null && typeof err === 'object' && 'message' in err
        ? (err as { message: string }).message
        : String(err);
      setSendError(msg);
    }
  };

  return (
    <div className="fade-in page-pad split" style={{ maxWidth: 1100, margin: '0 auto', gap: 20 }}>
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div className="row" style={{ marginBottom: 16, alignItems: 'flex-start' }}>
          <div>
            <Link href="/" className="btn ghost sm" style={{ marginBottom: 10 }}>
              <Icon name="arrow-l" size={14} /> Home
            </Link>
            <h1 className="t-h1">My Friends</h1>
          </div>
          <div className="spacer" />
          <button
            className="btn primary"
            style={{ alignSelf: 'flex-end', marginBottom: 2 }}
            onClick={() => { setShowAdd((v) => !v); setSendError(null); }}
          >
            <Icon name="plus" size={14} /> Add Friend
          </button>
        </div>

        {showAdd && (
          <div className="card" style={{ padding: 14, marginBottom: 14 }}>
            <div className="t-h3" style={{ marginBottom: 10 }}>Add Friend</div>
            <div className="row" style={{ gap: 8 }}>
              <input
                className="input"
                placeholder="Username..."
                aria-label="Username"
                value={addInput}
                onChange={(e) => setAddInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void handleSendRequest(); }}
                style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
              />
              <button className="btn primary sm" onClick={() => void handleSendRequest()}>
                <Icon name="send" size={13} /> Send Request
              </button>
              <button className="btn ghost sm" aria-label="Close" onClick={() => { setShowAdd(false); setSendError(null); }}>
                <Icon name="x" size={13} />
              </button>
            </div>
            {sendError && <div className="t-cap" style={{ marginTop: 8, color: 'var(--red-text)' }}>{sendError}</div>}
          </div>
        )}

        <div className="row" style={{
          padding: '8px 12px', background: 'var(--surface-2)',
          border: '1px solid var(--border)', borderRadius: 8, gap: 8, marginBottom: 16,
        }}>
          <Icon name="search" size={14} style={{ color: 'var(--text-3)' }} />
          <input
            style={{ background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 13, width: '100%' }}
            placeholder="Search friends..."
            aria-label="Search friends"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading && <div className="t-cap" style={{ textAlign: 'center', padding: 32 }}>Loading…</div>}
        {error && !loading && (
          <div className="t-cap" style={{ textAlign: 'center', padding: 32, color: 'var(--red-text)' }}>{error}</div>
        )}

        {!loading && (
          <>
            {sections.filter((s) => s.entries.length > 0).map((s) => (
              <Section key={s.title} title={s.title} count={s.entries.length}>
                {s.entries.map((f) => <FriendRow key={f.friendship.id} friend={f} onRemove={() => void removeFriend(f.friendship.id)} />)}
              </Section>
            ))}
            {filtered.length === 0 && search.trim() !== '' && (
              <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '32px 0', fontSize: 13 }}>
                No results for &quot;{search}&quot;
              </div>
            )}
            {filtered.length === 0 && search.trim() === '' && !loading && (
              <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '32px 0', fontSize: 13 }}>
                You haven&apos;t added any friends yet
              </div>
            )}
          </>
        )}

        <div className="t-cap" style={{ color: 'var(--text-3)', marginTop: 16 }}>
          {t('friends.summary', { online: onlineCount, away: awayCount, offline: offlineCount, total: friends.length })}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card" style={{ padding: 16 }}>
          <div className="row" style={{ marginBottom: 12 }}>
            <div className="t-h3">Requests</div>
            {requests.length > 0 && <span className="chip amber" style={{ marginLeft: 8 }}>{requests.length}</span>}
          </div>
          {requests.length === 0 ? (
            <div className="t-cap" style={{ color: 'var(--text-3)', fontSize: 13 }}>No pending requests</div>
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
                      <Icon name="check" size={12} /> Accept
                    </button>
                    <button className="btn ghost sm" style={{ flex: 1 }} onClick={() => void rejectRequest(r.friendship.id)}>
                      <Icon name="x" size={12} /> Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div className="t-h3" style={{ marginBottom: 12 }}>Suggested</div>
          {suggested.length === 0 ? (
            <div className="t-cap" style={{ color: 'var(--text-3)', fontSize: 13 }}>No suggestions available</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {suggested.map((s) => (
                <div key={s.id} className="row" style={{ gap: 10 }}>
                  <Avatar name={s.username} size={32} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="ellipsis" style={{ fontWeight: 600, fontSize: 13 }}>{s.username}</div>
                    <div className="t-cap">ELO {s.rating}</div>
                  </div>
                  <button className="btn sm" onClick={() => { void sendRequest(s.username); }}>
                    <Icon name="plus" size={12} /> Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
