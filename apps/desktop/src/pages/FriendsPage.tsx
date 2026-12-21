import React from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Icon, Avatar, LoadFailed, NoResults } from '../components/ui';
import { useUserStore } from '@/stores/userStore';
import { FriendsEmpty } from '../components/friends/FriendsEmpty';
import { SuggestedList } from '../components/friends/SuggestedList';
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

/** Not-found and repeated requests have their own message; anything else becomes a readable key. */
function friendRequestError(err: unknown, t: TFunction): string {
  console.error('[FriendsPage] friend request failed:', err);
  return t(errorKeyOf(err, { friends: true }));
}

export function ViewFriends({ navigate, blueColor: _blueColor, redColor: _redColor, navigateToProfile }: ViewFriendsProps): React.ReactElement {
  const [showAdd, setShowAdd] = React.useState(false);
  const [addInput, setAddInput] = React.useState('');
  const [search, setSearch]     = React.useState('');
  const [sendError, setSendError] = React.useState<string | null>(null);
  const [suggestError, setSuggestError] = React.useState<string | null>(null);
  const { t } = useTranslation();
  const addRef = React.useRef<HTMLInputElement>(null);
  const { isGuest, guestName, profile } = useUserStore();
  const username = profile?.username ?? guestName ?? '';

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

  React.useEffect(() => { if (showAdd) addRef.current?.focus(); }, [showAdd]);

  const showEmpty = friends.length === 0 && !loading && !error;
  const suggestedInMain = showEmpty && suggested.length > 0;
  const openAdd = (): void => { setShowAdd(true); setSendError(null); addRef.current?.focus(); };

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
              <Icon name="arrow-l" size={14}/> {t('nav.home')}
            </button>
            <h1 className="t-h1">{t('friends.title')}</h1>
          </div>
          <div className="spacer"/>
          <button
            className="btn primary"
            style={{ alignSelf: 'flex-end', marginBottom: 2 }}
            onClick={() => { setShowAdd(v => !v); setSendError(null); }}
          >
            <Icon name="plus" size={14}/> {t('friends.add')}
          </button>
        </div>

        {/* Add friend panel */}
        {showAdd && (
          <div className="card" style={{ padding: 14, marginBottom: 14 }}>
            <div className="t-h3" style={{ marginBottom: 10 }}>{t('friends.add')}</div>
            <div className="row" style={{ gap: 8 }}>
              <input
                ref={addRef}
                className="input"
                aria-label={t('auth.username')}
                placeholder={t('friends.usernamePlaceholder')}
                value={addInput}
                onChange={e => setAddInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void handleSendRequest(); }}
                style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
              />
              <button className="btn primary sm" onClick={() => void handleSendRequest()}>
                <Icon name="send" size={13}/> {t('friends.sendRequest')}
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
            placeholder={t('friends.searchPlaceholder')}
            aria-label={t('friends.searchLabel')}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {error && <LoadFailed error={error} onRetry={refresh} compact={friends.length > 0} />}
        {loading && friends.length === 0 && (
          <div className="t-cap" role="status" style={{ textAlign: 'center', padding: 32 }}>{t('common.loading')}</div>
        )}

        {friends.length > 0 && (
          <>
            {filtOnline.length > 0 && (
              <Section title={t('friends.sectionOnline')} count={filtOnline.length}>
                {filtOnline.map(f => <FriendRow key={f.friendship.id} friend={f} onViewProfile={navigateToProfile} />)}
              </Section>
            )}
            {filtAway.length > 0 && (
              <Section title={t('friends.sectionAway')} count={filtAway.length}>
                {filtAway.map(f => <FriendRow key={f.friendship.id} friend={f} onViewProfile={navigateToProfile} />)}
              </Section>
            )}
            {filtOffline.length > 0 && (
              <Section title={t('friends.sectionOffline')} count={filtOffline.length}>
                {filtOffline.map(f => <FriendRow key={f.friendship.id} friend={f} onViewProfile={navigateToProfile} />)}
              </Section>
            )}
            {filtered.length === 0 && <NoResults onClear={() => setSearch('')} />}
          </>
        )}
        {showEmpty && (
          <FriendsEmpty
            username={username}
            isGuest={isGuest}
            suggested={suggested}
            suggestError={suggestError}
            onAddFriend={openAdd}
            onSendRequest={(name) => void handleAddSuggested(name)}
          />
        )}

        {friends.length > 0 && (
          <div className="t-cap" style={{ color: 'var(--text-3)', marginTop: 'auto', paddingTop: 8 }}>
            {t('friends.summary', { online: onlineCount, away: awayCount, offline: offlineCount, total: friends.length })}
          </div>
        )}
      </div>

      {/* Right column */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, overflow: 'auto', minHeight: 0 }}>
        {/* Requests */}
        <div className="card" style={{ padding: 16 }}>
          <div className="row" style={{ marginBottom: 12 }}>
            <div className="t-h3">{t('friends.requests')}</div>
            {requests.length > 0 && (
              <span className="chip amber" style={{ marginLeft: 8 }}>{requests.length}</span>
            )}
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
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{r.profile.username}</div>
                      <div className="t-cap">{t('friends.elo', { rating: r.profile.rating })}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      className="btn primary sm"
                      style={{ flex: 1 }}
                      onClick={() => void acceptRequest(r.friendship.id)}
                    >
                      <Icon name="check" size={12}/> {t('friends.accept')}
                    </button>
                    <button
                      className="btn ghost sm"
                      style={{ flex: 1 }}
                      onClick={() => void rejectRequest(r.friendship.id)}
                    >
                      <Icon name="x" size={12}/> {t('friends.decline')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Suggested */}
        {!suggestedInMain && (
          <div className="card" style={{ padding: 16 }}>
            <div className="t-h3" style={{ marginBottom: 12 }}>{t('friends.suggested')}</div>
            {suggested.length === 0 ? (
              <div className="t-cap" style={{ color: 'var(--text-3)', fontSize: 13 }}>{t('friends.noSuggestions')}</div>
            ) : (
              <SuggestedList suggested={suggested} onAdd={(name) => { void handleAddSuggested(name); }} />
            )}
            {suggestError && (
              <div className="t-cap" style={{ marginTop: 8, color: 'var(--danger-text)' }}>{suggestError}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
