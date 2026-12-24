'use client';

import { useTranslation } from 'react-i18next';
import { supabaseService } from '@/services/supabase.service';
import { LoadFailed } from '@/components/ui';
import { useLoad } from '@/hooks/useLoad';

interface HeadToHeadCardProps { myId: string; rivalId: string; rivalName: string }

/** The online matches between the reader and this player. */
export function HeadToHeadCard({ myId, rivalId, rivalName }: HeadToHeadCardProps): React.ReactElement {
  const { t } = useTranslation();
  const { data, error, reload } = useLoad(`h2h-${myId}-${rivalId}`, () => supabaseService.stats.getHeadToHead(myId, rivalId));
  const facts = [
    { key: 'won', value: data?.won, label: t('friends.youWon'), color: 'var(--green-text)' },
    { key: 'drawn', value: data?.drawn, label: t('friends.draws'), color: 'var(--text)' },
    { key: 'lost', value: data?.lost, label: t('friends.theyWon', { name: rivalName }), color: 'var(--danger-text)' },
  ];
  return (
    <section className="card profile-card">
      <h2 className="t-h3">{t('profile.headToHead')}</h2>
      {error ? <LoadFailed error={error} onRetry={reload} compact /> : (
        <div className="h2h">{facts.map((f) => <div key={f.key}><b style={{ color: f.color }}>{f.value ?? '—'}</b><span className="t-cap">{f.label}</span></div>)}</div>
      )}
    </section>
  );
}
