import { useTranslation } from 'react-i18next';
import { Icon, RadioCard } from '../ui';

interface RatedChoiceProps {
  rated: boolean;
  onChange: (rated: boolean) => void;
}

const OPTIONS = [
  { value: true, icon: 'trophy', key: 'rated' },
  { value: false, icon: 'users', key: 'casual' },
] as const;

/** Rated or casual, offered only for private rooms. */
export function RatedChoice({ rated, onChange }: RatedChoiceProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <section className="card" style={{ padding: 20 }}>
      <div className="row" style={{ marginBottom: 14 }}>
        <span style={{
          width: 22, height: 22, borderRadius: 999, background: 'var(--surface-2)', border: '1px solid var(--border-hi)',
          display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700, color: 'var(--text-2)', fontFamily: 'var(--font-mono)',
        }}>3</span>
        <h2 id="rated-title" className="t-h3">{t('create.ratedChoice')}</h2>
      </div>
      <div role="radiogroup" aria-labelledby="rated-title" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {OPTIONS.map((o) => {
          const active = rated === o.value;
          const title = t(`create.${o.key}`);
          const desc = t(`create.${o.key}Desc`);
          return (
            <RadioCard
              key={o.key}
              name="rated"
              label={`${title}, ${desc}`}
              checked={active}
              onSelect={() => onChange(o.value)}
              style={{
                padding: 14, borderRadius: 10, textAlign: 'left', cursor: 'default',
                background: active ? 'rgba(59,130,246,.10)' : 'var(--surface-2)',
                border: active ? '1px solid var(--blue)' : '1px solid var(--border)',
              }}
            >
              <Icon name={o.icon} size={18} style={{ color: active ? 'var(--blue-text)' : 'var(--text-2)', marginBottom: 10 }} />
              <div style={{ fontSize: 13, fontWeight: 700 }}>{title}</div>
              <div className="t-cap" style={{ marginTop: 2 }}>{desc}</div>
            </RadioCard>
          );
        })}
      </div>
    </section>
  );
}
