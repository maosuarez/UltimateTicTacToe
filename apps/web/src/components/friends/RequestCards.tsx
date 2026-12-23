import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Icon } from '@/components/ui';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import type { FriendRequest } from '@/types/friends.types';

function RequestCard({ title, empty, requests, children }: {
  title: string;
  empty: string;
  requests: FriendRequest[];
  children: (request: FriendRequest) => React.ReactNode;
}): React.ReactElement {
  return (
    <section className={`card request-card${requests.length === 0 ? ' wide-only' : ''}`} aria-label={title} style={{ padding: 16 }}>
      <div className="row" style={{ marginBottom: 12 }}>
        <h2 className="t-h3">{title}</h2>
        {requests.length > 0 && <span className="chip amber" style={{ marginLeft: 8 }}>{requests.length}</span>}
      </div>
      {requests.length === 0 ? (
        <div className="t-cap" style={{ color: 'var(--text-3)', fontSize: 13 }}>{empty}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{requests.map(children)}</div>
      )}
    </section>
  );
}

function Person({ request: r, children }: { request: FriendRequest; children?: React.ReactNode }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="row" style={{ gap: 10 }}>
      <Avatar name={r.profile.username} userId={r.profile.id} avatarUrl={r.profile.avatarUrl} size={32} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.profile.username}</div>
        <div className="t-cap">{t('friends.elo', { rating: r.profile.rating })}</div>
      </div>
      {children}
    </div>
  );
}

interface ReceivedProps {
  requests: FriendRequest[];
  onAccept: (friendshipId: string) => void;
  onDecline: (friendshipId: string) => void;
}

/** Requests waiting for the user's answer. */
export function ReceivedRequests({ requests, onAccept, onDecline }: ReceivedProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <RequestCard title={t('friends.received')} empty={t('friends.noRequests')} requests={requests}>
      {(r) => (
        <div key={r.friendship.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Person request={r} />
          <div className="row" style={{ gap: 6 }}>
            <button className="btn primary sm" style={{ flex: 1 }} onClick={() => onAccept(r.friendship.id)}>
              <Icon name="check" size={12} /> {t('friends.accept')}
            </button>
            <button className="btn ghost sm" style={{ flex: 1 }} onClick={() => onDecline(r.friendship.id)}>
              <Icon name="x" size={12} /> {t('friends.decline')}
            </button>
          </div>
        </div>
      )}
    </RequestCard>
  );
}

interface SentProps {
  requests: FriendRequest[];
  /** Rejects when the request could not be withdrawn. */
  onCancel: (friendshipId: string) => Promise<void>;
}

/** Requests the user sent, pending until the other player answers. */
export function SentRequests({ requests, onCancel }: SentProps): React.ReactElement {
  const { t } = useTranslation();
  const [canceling, setCanceling] = useState<string | null>(null);
  const [error, setError] = useState<ErrorKey | null>(null);

  const cancel = async (friendshipId: string): Promise<void> => {
    setCanceling(friendshipId);
    setError(null);
    try {
      await onCancel(friendshipId);
    } catch (err) {
      console.error('[SentRequests] cancel failed:', err);
      setError(errorKeyOf(err));
    } finally {
      setCanceling(null);
    }
  };

  return (
    <div className="request-card">
      <RequestCard title={t('friends.sent')} empty={t('friends.noSentRequests')} requests={requests}>
        {(r) => (
          <Person key={r.friendship.id} request={r}>
            <span className="chip">{t('friends.pending')}</span>
            <button className="btn ghost sm" disabled={canceling !== null} aria-label={t('friends.cancelRequestTo', { name: r.profile.username })} onClick={() => void cancel(r.friendship.id)}>
              {t('common.cancel')}
            </button>
          </Person>
        )}
      </RequestCard>
      {error && <div className="t-cap" role="alert" style={{ marginTop: 8, color: 'var(--danger-text)' }}>{t(error)}</div>}
    </div>
  );
}
