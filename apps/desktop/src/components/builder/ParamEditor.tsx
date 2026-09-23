import { useId } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { IrComparison, IrCounter, IrSpot } from '@ultimate-tricki/types';
import type { ParamSpec } from '@/config/aiBlocks';
import { CellPicker } from './CellPicker';

/** A param's editable value: a plain number, or one of the string enum params (`counter`, `comparison`, `spot`). */
export type ParamValue = number | IrCounter | IrComparison | IrSpot;

/** Locale namespace (`builder.<ns>.<value>`) of each enum param's option labels. */
const OPTION_NAMESPACE = { counter: 'counters', comparison: 'comparisons', spot: 'spots' } as const;

export interface ParamEditorProps {
  spec: ParamSpec;
  /** Current value; falls back to the spec's default when missing. */
  value: ParamValue | undefined;
  onChange: (value: ParamValue) => void;
}

/**
 * Renders a number param as a range slider (clamped to IR limits) — or, for a
 * board square, a 3x3 picker — and an enum param as a native select.
 */
export const ParamEditor: FC<ParamEditorProps> = ({ spec, value, onChange }) => {
  const { t } = useTranslation();
  const label = t(`builder.params.${spec.key}.label`, { defaultValue: spec.label });
  const hint = t(`builder.params.${spec.key}.hint`, { defaultValue: spec.hint });
  const selectId = useId();

  if (spec.kind === 'number') {
    const current = typeof value === 'number' ? value : spec.min;
    return (
      <div className="block-param nodrag nopan">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="t-cap" style={{ fontWeight: 600 }}>{label}</span>
          <span className="t-mono" style={{ fontSize: 12, fontWeight: 600 }}>{current}</span>
        </div>
        {spec.key === 'cell' ? (
          <CellPicker label={label} value={current} onChange={onChange} />
        ) : (
          <input
            type="range"
            aria-label={label}
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={current}
            onChange={(e) => onChange(Number(e.target.value))}
          />
        )}
        <div className="t-cap dim">{hint}</div>
      </div>
    );
  }

  // spec.kind === 'enum': spec.options carries both the value domain and its display label.
  const current = typeof value === 'string' ? value : (spec.options[0]?.value ?? '');
  const optNamespace = OPTION_NAMESPACE[spec.key];

  return (
    <div className="block-param nodrag nopan">
      <label className="t-cap" style={{ fontWeight: 600 }} htmlFor={selectId}>{label}</label>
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
          <option key={opt.value} value={opt.value}>
            {t(`builder.${optNamespace}.${opt.value}`, { defaultValue: opt.label })}
          </option>
        ))}
      </select>
      <div className="t-cap dim">{hint}</div>
    </div>
  );
};
