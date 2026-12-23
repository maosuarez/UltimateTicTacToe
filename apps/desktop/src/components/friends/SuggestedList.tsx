import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Icon } from '@/components/ui';
import type { UserProfile } from '@/types/user.types';

interface SuggestedListProps {
  suggested: UserProfile[];
  /** Settles when the request has been sent, or has failed and been reported. */
  onAdd: (username: string) => Promise<void>;
}

export function SuggestedList({ suggested, onAdd }: SuggestedListProps): React.ReactElement {
  const { t } = useTranslation();
  const [sending, setSending] = useState<string | null>(null);
  const add = async (username: string): Promise<void> => {
    setSending(username);
    try {
      await onAdd(username);
    } finally {
      setSending(null);
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {suggested.map((s) => (
        <div key={s.id} className="row" style={{ gap: 10 }}>
          <Avatar name={s.username} userId={s.id} avatarUrl={s.avatarUrl} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="ellipsis" style={{ fontWeight: 600, fontSize: 13 }}>{s.username}</div>
            <div className="t-cap">ELO {s.rating}</div>
          </div>
          <button className="btn sm" aria-label={t('empty.friends.addNamed', { name: s.username })} disabled={sending !== null} onClick={() => void add(s.username)}>
            <Icon name={sending === s.username ? 'spinner' : 'plus'} size={12} /> {t('empty.friends.addShort')}
          </button>
        </div>
      ))}
    </div>
  );
}
