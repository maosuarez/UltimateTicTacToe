import React from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Icon, Avatar, LoadFailed } from '../components/ui';
import { FriendRow, FriendSection as Section } from '../components/friends/FriendRow';
import { errorKeyOf } from '@/utils/errorMessage';
import type { ScreenName } from '@ultimate-tricki/types';
import { useFriends } from '@/hooks/useFriends';

interface ViewFriendsProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  navigateToProfile?: (userId: string) => void;
}

/** The not-found message is specific and safe; anything else becomes a readable key. */
function friendRequestError(err: unknown, t: TFunction): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
  if (code === 'USER_NOT_FOUND' && err instanceof Object && 'message' in err) return String(err.message);
  if (code === '23505') return t('friends.alreadyRequested');
  console.error('[FriendsPage] friend request failed:', err);
  return t(errorKeyOf(err));
}

export function ViewFriends({ navigate, blueColor: _blueColor, redColor: _redColor, navigateToProfile }: ViewFriendsProps): React.ReactElement {
  const [showAdd, setShowAdd] = React.useState(false);
  const [addInput, setAddInput] = React.useState('');
  const [search, setSearch]     = React.useState('');
  const [sendError, setSendError] = React.useState<string | null>(null);
  const [suggestError, setSuggestError] = React.useState<string | null>(null);
  const { t } = useTranslation();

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
  } = useFriends();

  const filtered    = friends.filter(f =>
    search.trim() === '' ||
    f.profile.username.toLowerCase().includes(search.toLowerCase())
  );
  const filtOnline  = filtered.filter(f => f.onlineStatus === 'online');
  const filtAway    = filtered.filter(f => f.onlineStatus === 'away');
  const filtOffline = filtered.filter(f => f.onlineStatus === 'offline');

  const handleSendRequest = async () => {
    const username = addInput.trim();
    if (!username) return;
    setSendError(null);
    try {
      await sendRequest(username);
      setAddInput('');
      setShowAdd(false);
    } catch (err) {
      setSendError(friendRequestError(err, t));
    }
  };

  const handleAddSuggested = async (username: string): Promise<void> => {
    setSuggestError(null);
    try {
      await sendRequest(username);
    } catch (err) {
      setSuggestError(friendRequestError(err, t));
    }
  };

  return (
    <div className="fade-in" style={{ padding: 28, display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, height: '100%', overflow: 'hidden' }}>

      {/* Left column */}
      <div style={{ display: 'flex', flexDirection: 'column', overflow: 'auto', minHeight: 0 }}>
        {/* Header */}
        <div className="row" style={{ marginBottom: 16, alignItems: 'flex-start' }}>
          <div>
            <button className="btn ghost sm" onClick={() => navigate('home')} style={{ marginBottom: 10 }}>
              <Icon name="arrow-l" size={14}/> Home
            </button>
            <div className="t-h1">My Friends</div>
          </div>
          <div className="spacer"/>
          <button
            className="btn primary"
            style={{ alignSelf: 'flex-end', marginBottom: 2 }}
            onClick={() => { setShowAdd(v => !v); setSendError(null); }}
          >
            <Icon name="plus" size={14}/> Add Friend
          </button>
        </div>

        {/* Add friend panel */}
        {showAdd && (
          <div className="card" style={{ padding: 14, marginBottom: 14 }}>
            <div className="t-h3" style={{ marginBottom: 10 }}>Add Friend</div>
            <div className="row" style={{ gap: 8 }}>
              <input
                className="input"
                placeholder="Username..."
                value={addInput}
                onChange={e => setAddInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void handleSendRequest(); }}
                style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
              />
              <button className="btn primary sm" onClick={() => void handleSendRequest()}>
                <Icon name="send" size={13}/> Send Request
              </button>
              <button className="btn ghost sm" onClick={() => { setShowAdd(false); setSendError(null); }}>
                <Icon name="x" size={13}/>
              </button>
            </div>
            {sendError && (
              <div className="t-cap" style={{ marginTop: 8, color: 'var(--danger-text)' }}>{sendError}</div>
            )}
          </div>
        )}

        {/* Search */}
        <div className="row" style={{
          padding: '8px 12px', background: 'var(--surface-2)',
          border: '1px solid var(--border)', borderRadius: 8, gap: 8, marginBottom: 16,
        }}>
          <Icon name="search" size={14} style={{ color: 'var(--text-3)' }}/>
          <input
            style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)', fontSize: 13, width: '100%' }}
            placeholder="Search friends..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Loading / error states */}
        {loading && (
          <div className="t-cap" style={{ textAlign: 'center', padding: 32 }}>Loading…</div>
        )}
        {error && !loading && <LoadFailed error={error} onRetry={refresh} />}

        {/* Friend sections */}
        {!loading && (
          <>
            {filtOnline.length > 0 && (
              <Section title="Online Now" count={filtOnline.length}>
                {filtOnline.map(f => <FriendRow key={f.friendship.id} friend={f} onViewProfile={navigateToProfile} />)}
              </Section>
            )}
            {filtAway.length > 0 && (
              <Section title="Away" count={filtAway.length}>
                {filtAway.map(f => <FriendRow key={f.friendship.id} friend={f} onViewProfile={navigateToProfile} />)}
              </Section>
            )}
            {filtOffline.length > 0 && (
              <Section title="Offline" count={filtOffline.length}>
                {filtOffline.map(f => <FriendRow key={f.friendship.id} friend={f} onViewProfile={navigateToProfile} />)}
              </Section>
            )}
            {filtered.length === 0 && search.trim() !== '' && (
              <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '32px 0', fontSize: 13 }}>
                <Icon name="search" size={20} style={{ display: 'block', margin: '0 auto 8px' }}/>
                No results for "{search}"
              </div>
            )}
            {filtered.length === 0 && search.trim() === '' && !loading && !error && (
              <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '32px 0', fontSize: 13 }}>
                You haven't added any friends yet
              </div>
            )}
          </>
        )}

        <div className="t-cap" style={{ color: 'var(--text-3)', marginTop: 'auto', paddingTop: 8 }}>
          {onlineCount} online · {awayCount} away · {offlineCount} offline — {friends.length} friends total
        </div>
      </div>

      {/* Right column */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, overflow: 'auto', minHeight: 0 }}>
        {/* Requests */}
        <div className="card" style={{ padding: 16 }}>
          <div className="row" style={{ marginBottom: 12 }}>
            <div className="t-h3">Requests</div>
            {requests.length > 0 && (
              <span className="chip amber" style={{ marginLeft: 8 }}>{requests.length}</span>
            )}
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
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{r.profile.username}</div>
                      <div className="t-cap">ELO {r.profile.rating}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      className="btn primary sm"
                      style={{ flex: 1 }}
                      onClick={() => void acceptRequest(r.friendship.id)}
                    >
                      <Icon name="check" size={12}/> Accept
                    </button>
                    <button
                      className="btn ghost sm"
                      style={{ flex: 1 }}
                      onClick={() => void rejectRequest(r.friendship.id)}
                    >
                      <Icon name="x" size={12}/> Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Suggested */}
        <div className="card" style={{ padding: 16 }}>
          <div className="t-h3" style={{ marginBottom: 12 }}>Suggested</div>
          {suggested.length === 0 ? (
            <div className="t-cap" style={{ color: 'var(--text-3)', fontSize: 13 }}>No suggestions available</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {suggested.map(s => (
                <div key={s.id} className="row" style={{ gap: 10 }}>
                  <Avatar name={s.username} size={32} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{s.username}</div>
                    <div className="t-cap">ELO {s.rating}</div>
                  </div>
                  <button className="btn sm" onClick={() => { void handleAddSuggested(s.username); }}>
                    <Icon name="plus" size={12}/> Add
                  </button>
                </div>
              ))}
            </div>
          )}
          {suggestError && (
            <div className="t-cap" style={{ marginTop: 8, color: 'var(--danger-text)' }}>{suggestError}</div>
          )}
        </div>
      </div>
    </div>
  );
}
