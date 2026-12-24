'use client';

import { useState, type PointerEvent } from 'react';
import { useFormat } from '@/hooks/useFormat';

const WIDTH = 600;
const HEIGHT = 150;
const EDGE = 10;

/** The rating match by match, with the value under the pointer. The parent says it in words. */
export function RatingLine({ points }: { points: number[] }): React.ReactElement {
  const format = useFormat();
  const [over, setOver] = useState<number | null>(null);
  const low = Math.min(...points);
  const high = Math.max(...points);
  const at = points.map((p, i) => [
    (i * WIDTH) / Math.max(1, points.length - 1),
    HEIGHT - EDGE - ((p - low) / (high - low || 1)) * (HEIGHT - 2 * EDGE),
  ] as const);
  const line = at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const index = over ?? points.length - 1;
  const [dotX, dotY] = at[index];
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const box = e.currentTarget.getBoundingClientRect();
    setOver(Math.min(points.length - 1, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * (points.length - 1)))));
  };
  return (
    <div className="rating-chart">
      <div className="rating-scale t-mono"><span>{format.number(high)}</span><span>{format.number(low)}</span></div>
      <div className="rating-plot" onPointerMove={move} onPointerLeave={() => setOver(null)}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
          <defs>
            <linearGradient id="rating-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--blue)" stopOpacity={0.35} />
              <stop offset="1" stopColor="var(--blue)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={`${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}z`} fill="url(#rating-area)" />
          <path d={line} fill="none" stroke="var(--blue-hi)" strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="rating-dot" style={{ left: `${(dotX / WIDTH) * 100}%`, top: `${(dotY / HEIGHT) * 100}%` }}>
          {over !== null && <span className="rating-tip t-mono">{format.number(points[index])}</span>}
        </span>
      </div>
    </div>
  );
}
