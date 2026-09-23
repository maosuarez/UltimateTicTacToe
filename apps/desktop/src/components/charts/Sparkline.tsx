import { type FC, memo } from 'react';

export interface SparklineProps {
  /** Oldest first. */
  values: readonly number[];
  /** Accessible description, e.g. "CPU usage". */
  label: string;
  /** Fixed scale bounds; default to the data range. */
  min?: number;
  max?: number;
  width?: number;
  height?: number;
}

/** A tiny inline-SVG line chart (no chart library), drawn in `currentColor`. */
export const Sparkline: FC<SparklineProps> = memo(({ values, label, min, max, width = 160, height = 36 }) => {
  const lo = min ?? Math.min(...values, 0);
  const hi = max ?? Math.max(...values, lo + 1);
  const span = hi - lo || 1;
  const pad = 2;
  const x = (i: number): number => (values.length <= 1 ? width / 2 : (i / (values.length - 1)) * (width - 2 * pad) + pad);
  const y = (v: number): number => height - pad - ((Math.min(hi, Math.max(lo, v)) - lo) / span) * (height - 2 * pad);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');

  return (
    <svg className="sparkline" role="img" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <line x1={pad} x2={width - pad} y1={height - pad} y2={height - pad} className="sparkline-base" />
      {values.length > 1 && <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />}
      {values.length === 1 && <circle cx={x(0)} cy={y(values[0])} r={2} fill="currentColor" />}
    </svg>
  );
});
Sparkline.displayName = 'Sparkline';
