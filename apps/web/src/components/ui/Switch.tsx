interface SwitchProps {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
}

export function Switch({ on, onChange, label }: SwitchProps): React.ReactElement {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch${on ? ' on' : ''}`} onClick={() => onChange(!on)} />
  );
}
