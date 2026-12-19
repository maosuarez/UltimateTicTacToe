import { Icon } from '../ui';

interface RatedChoiceProps {
  rated: boolean;
  onChange: (rated: boolean) => void;
}

const OPTIONS = [
  { value: true, icon: 'trophy', title: 'Rated', desc: 'Changes both ratings' },
  { value: false, icon: 'users', title: 'Casual', desc: 'Ratings stay the same' },
];

/** Rated or casual, offered only for private rooms. */
export function RatedChoice({ rated, onChange }: RatedChoiceProps): React.ReactElement {
  return (
    <div className="card" style={{ padding: 20 }}>
      <div className="row" style={{ marginBottom: 14 }}>
        <span style={{
          width: 22, height: 22, borderRadius: 999, background: 'var(--surface-2)', border: '1px solid var(--border-hi)',
          display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700, color: 'var(--text-2)', fontFamily: 'var(--font-mono)',
        }}>3</span>
        <span className="t-h3">Rated or casual</span>
      </div>
      <div role="radiogroup" aria-label="Rated or casual" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {OPTIONS.map((o) => {
          const active = rated === o.value;
          return (
            <button
              key={o.title}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.value)}
              style={{
                padding: 14, borderRadius: 10, textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'default',
                background: active ? 'rgba(59,130,246,.10)' : 'var(--surface-2)',
                border: active ? '1px solid var(--blue)' : '1px solid var(--border)',
              }}
            >
              <Icon name={o.icon} size={18} style={{ color: active ? 'var(--blue)' : 'var(--text-2)', marginBottom: 10 }} />
              <div style={{ fontSize: 13, fontWeight: 700 }}>{o.title}</div>
              <div className="t-cap" style={{ marginTop: 2 }}>{o.desc}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
