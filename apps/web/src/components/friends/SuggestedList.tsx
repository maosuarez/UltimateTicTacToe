import { useTranslation } from 'react-i18next';
import { Avatar, Icon } from '@/components/ui';
import type { UserProfile } from '@/types/user.types';

interface SuggestedListProps {
  suggested: UserProfile[];
  onAdd: (username: string) => void;
}

export function SuggestedList({ suggested, onAdd }: SuggestedListProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {suggested.map((s) => (
        <div key={s.id} className="row" style={{ gap: 10 }}>
          <Avatar name={s.username} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="ellipsis" style={{ fontWeight: 600, fontSize: 13 }}>{s.username}</div>
            <div className="t-cap">ELO {s.rating}</div>
          </div>
          <button className="btn sm" aria-label={t('empty.friends.addNamed', { name: s.username })} onClick={() => onAdd(s.username)}>
            <Icon name="plus" size={12} /> {t('empty.friends.addShort')}
          </button>
        </div>
      ))}
    </div>
  );
}
