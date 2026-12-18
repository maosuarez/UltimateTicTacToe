import type { CSSProperties, ReactNode } from 'react';

interface RadioCardProps {
  /** Same for every option of the group. */
  name: string;
  checked: boolean;
  onSelect: () => void;
  label: string;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Option drawn with any content, backed by a native radio button: Tab and the arrow keys come with it. */
export function RadioCard({ name, checked, onSelect, label, disabled, className = '', style, children }: RadioCardProps): React.ReactElement {
  return (
    <label className={`radio-card ${className}`} style={style}>
      <input type="radio" className="sr-only" name={name} aria-label={label} checked={checked} disabled={disabled} onChange={onSelect} />
      {children}
    </label>
  );
}

interface ColorChoiceProps {
  name: string;
  label: string;
  /** Color to its accessible name. */
  colors: Record<string, string>;
  value: string;
  onChange: (color: string) => void;
}

export function ColorChoice({ name, label, colors, value, onChange }: ColorChoiceProps): React.ReactElement {
  return (
    <div role="radiogroup" aria-label={label} className="row" style={{ gap: 6 }}>
      {Object.entries(colors).map(([color, colorName]) => (
        <RadioCard
          key={color}
          name={name}
          label={colorName}
          checked={color === value}
          onSelect={() => onChange(color)}
          style={{
            width: 24, height: 24, borderRadius: '50%', background: color, cursor: 'pointer',
            boxShadow: color === value ? '0 0 0 2px var(--bg), 0 0 0 4px var(--text)' : 'none',
          }}
        />
      ))}
    </div>
  );
}
