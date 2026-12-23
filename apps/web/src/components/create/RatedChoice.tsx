'use client';

import { useTranslation } from 'react-i18next';
import { Icon, RadioCard } from '@/components/ui';

interface RatedChoiceProps {
  rated: boolean;
  onChange: (rated: boolean) => void;
}

/** Rated or casual, offered only for private rooms. */
export function RatedChoice({ rated, onChange }: RatedChoiceProps): React.ReactElement {
  const { t } = useTranslation();
  const options = [
    { value: true, icon: 'trophy', title: t('game.matchRated'), desc: t('create.ratedDesc') },
    { value: false, icon: 'users', title: t('game.matchCasual'), desc: t('create.casualDesc') },
  ];
  return (
    <div className="card create-section" style={{ padding: 20 }}>
      <div className="row" style={{ marginBottom: 14 }}>
        <span style={{
          width: 22, height: 22, borderRadius: 999, background: 'var(--surface-2)', border: '1px solid var(--border-hi)',
          display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, color: 'var(--text-2)', fontFamily: 'var(--font-mono)',
        }}>3</span>
        <span className="t-h3">{t('create.ratedChoice')}</span>
      </div>
      <div role="radiogroup" aria-label={t('create.ratedChoice')} className="grid-4" style={{ gap: 10 }}>
        {options.map((o) => {
          const active = rated === o.value;
          return (
            <RadioCard
              key={String(o.value)}
              name="rated"
              checked={active}
              onSelect={() => onChange(o.value)}
              label={`${o.title}, ${o.desc}`}
              className="option-card"
              style={{
                padding: 14, borderRadius: 10, cursor: 'pointer',
                background: active ? 'rgba(59,130,246,.10)' : 'var(--surface-2)',
                border: active ? '1px solid var(--blue)' : '1px solid var(--border)',
              }}
            >
              <Icon name={o.icon} size={18} style={{ color: active ? 'var(--blue-text)' : 'var(--text-2)', marginBottom: 10 }} />
              <div style={{ fontSize: 13, fontWeight: 700 }}>{o.title}</div>
              <div className="t-cap" style={{ marginTop: 2 }}>{o.desc}</div>
            </RadioCard>
          );
        })}
      </div>
    </div>
  );
}
