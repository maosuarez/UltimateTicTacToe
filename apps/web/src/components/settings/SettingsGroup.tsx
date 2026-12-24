'use client';

/** A titled card of settings. */
export function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }): React.ReactElement {
  return (
    <div style={{ marginBottom: 28 }}>
      <div className="t-h3" style={{ marginBottom: 12 }}>{title}</div>
      <div className="card" style={{ overflow: 'hidden' }}>{children}</div>
    </div>
  );
}

interface SettingsRowProps {
  label: string;
  desc?: string;
  control: React.ReactNode;
  last?: boolean;
}

/** One setting: what it is and its control. */
export function SettingsRow({ label, desc, control, last }: SettingsRowProps): React.ReactElement {
  return (
    <div
      className="row wrap"
      style={{ padding: 'calc(var(--density-pad) + 2px) 18px', borderBottom: last ? 'none' : '1px solid var(--border)', gap: 'var(--density-gap)' }}
    >
      <div style={{ flex: '1 1 200px', minWidth: 0, overflowWrap: 'anywhere' }}>
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{label}</div>
        {desc && <div className="t-cap" style={{ marginTop: 2 }}>{desc}</div>}
      </div>
      {control}
    </div>
  );
}
