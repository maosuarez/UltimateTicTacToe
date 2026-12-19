import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Avatar, Dialog, Icon } from '@/components/ui';
import type { FriendWithStatus } from '@/types/friends.types';

interface FriendRowProps {
  friend: FriendWithStatus;
  onRemove: () => void;
}

export function FriendRow({ friend, onRemove }: FriendRowProps): React.ReactElement {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const name = friend.profile.username;
  return (
    <div className="row" style={{
      padding: '10px 12px', borderRadius: 8,
      background: 'var(--surface-2)', border: '1px solid var(--border)', gap: 10,
    }}>
      <Avatar name={name} size={34} status={friend.onlineStatus ?? undefined} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ellipsis" style={{ fontWeight: 600, fontSize: 13 }}>{name}</div>
        <div className="t-cap ellipsis" style={{ color: 'var(--text-3)' }}>{t(`friends.status.${friend.onlineStatus ?? 'unknown'}`)}</div>
      </div>
      <Link href={`/profile/${friend.profile.id}`} className="btn icon ghost" title={t('friends.viewProfile')} aria-label={t('friends.viewProfileOf', { name })}>
        <Icon name="user" size={14} />
      </Link>
      <button className="btn icon ghost" title={t('friends.remove')} aria-label={t('friends.removeName', { name })} onClick={() => setConfirming(true)}>
        <Icon name="x" size={14} />
      </button>
      {confirming && (
        <Dialog label={t('friends.removeTitle', { name })} onClose={() => setConfirming(false)} width="320px" style={{ padding: 24 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8, overflowWrap: 'anywhere' }}>{t('friends.removeTitle', { name })}</div>
            <div className="t-cap">{t('friends.removeBody')}</div>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn ghost" style={{ flex: 1 }} onClick={() => setConfirming(false)}>{t('common.cancel')}</button>
            <button className="btn danger" style={{ flex: 1 }} onClick={() => { setConfirming(false); onRemove(); }}>{t('friends.remove')}</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
