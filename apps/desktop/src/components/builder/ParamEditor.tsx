import type { FC } from 'react';
import type { IrComparison, IrCounter } from '@ultimate-tricki/types';
import type { ParamSpec } from '@/config/aiBlocks';

/** A param's editable value: a plain number, or one of the string enums a `count_check` param can hold. */
export type ParamValue = number | IrCounter | IrComparison;

export interface ParamEditorProps {
  spec: ParamSpec;
  /** Current value; falls back to the spec's default when missing. */
  value: ParamValue | undefined;
  onChange: (value: ParamValue) => void;
}

/** Renders a number param as a range slider (clamped to IR limits) or an enum param as a native select. */
export const ParamEditor: FC<ParamEditorProps> = ({ spec, value, onChange }) => {
  if (spec.kind === 'number') {
    const current = typeof value === 'number' ? value : spec.min;
    return (
      <div className="block-param nodrag nopan">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="t-cap" style={{ fontWeight: 600 }}>{spec.label}</span>
          <span className="t-mono" style={{ fontSize: 12, fontWeight: 600 }}>{current}</span>
        </div>
        <input
          type="range"
          aria-label={spec.label}
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={current}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <div className="t-cap dim">{spec.hint}</div>
      </div>
    );
  }

  // spec.kind === 'enum': spec.options carries both the value domain and its display label.
  const selectId = `param-${spec.key}`;
  const current = typeof value === 'string' ? value : (spec.options[0]?.value ?? '');
  return (
    <div className="block-param nodrag nopan">
      <label className="t-cap" style={{ fontWeight: 600 }} htmlFor={selectId}>{spec.label}</label>
      <select
        id={selectId}
        className="input nodrag nopan"
        value={current}
        onChange={(e) => {
          const opt = spec.options.find((o) => o.value === e.target.value);
          if (opt) onChange(opt.value);
        }}
      >
        {spec.options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <div className="t-cap dim">{spec.hint}</div>
    </div>
  );
};
