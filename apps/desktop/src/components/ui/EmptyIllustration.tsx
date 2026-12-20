import React from 'react';

export type EmptyKind = 'replays' | 'friends' | 'rooms';

const cell = (x: number, y: number): React.ReactElement => (
  <rect key={`${x}-${y}`} className="es-cell" x={x} y={y} width="34" height="34" rx="6" />
);
const markX = (cx: number, cy: number, r: number, cls = '', style?: React.CSSProperties): React.ReactElement => (
  <g className={`es-x ${cls}`} style={style}><path d={`M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}`} /></g>
);
const markO = (cx: number, cy: number, r: number, cls = '', style?: React.CSSProperties): React.ReactElement => (
  <g className={`es-o ${cls}`} style={style}><circle cx={cx} cy={cy} r={r} /></g>
);

const SAMPLE: ReadonlyArray<[number, 'X' | 'O']> = [[4, 'X'], [1, 'O'], [0, 'X'], [6, 'O'], [8, 'X']];
const at = (i: number): [number, number] => [42 + (i % 3) * 38 + 17, 6 + Math.floor(i / 3) * 38 + 17];

function Replays(): React.ReactElement {
  const a = at(0);
  const b = at(8);
  return (
    <svg className="es-art" viewBox="0 0 194 146" aria-hidden="true" focusable="false">
      <rect className="es-board" x="36" y="0" width="122" height="122" rx="14" />
      {Array.from({ length: 9 }, (_, i) => cell(42 + (i % 3) * 38, 6 + Math.floor(i / 3) * 38))}
      {SAMPLE.map(([i, m], n) => {
        const [x, y] = at(i);
        const style = { animationName: `es-mv${n}` };
        return m === 'X' ? <React.Fragment key={n}>{markX(x, y, 9, 'es-mv', style)}</React.Fragment> : <React.Fragment key={n}>{markO(x, y, 10, 'es-mv', style)}</React.Fragment>;
      })}
      <line className="es-win" x1={a[0] - 8} y1={a[1] - 8} x2={b[0] + 8} y2={b[1] + 8} />
      <rect className="es-track" x="36" y="136" width="122" height="4" rx="2" />
      <rect className="es-fill" x="36" y="136" width="122" height="4" rx="2" />
    </svg>
  );
}

function Friends(): React.ReactElement {
  return (
    <svg className="es-art" viewBox="0 0 198 138" aria-hidden="true" focusable="false">
      <rect className="es-board" x="0" y="8" width="198" height="122" rx="14" />
      {Array.from({ length: 15 }, (_, i) => cell(6 + (i % 5) * 38, 14 + Math.floor(i / 5) * 38))}
      <g className="es-walkx">{markX(61, 69, 9)}</g>
      <g className="es-walko">{markO(137, 69, 10)}</g>
      <rect className="es-meet" x="82" y="52" width="34" height="34" rx="6" />
      <path className="es-star" d="M99.0 58.5L101.8 65.6L109.5 66.1L103.6 71.0L105.5 78.4L99.0 74.3L92.5 78.4L94.4 71.0L88.5 66.1L96.2 65.6z" />
    </svg>
  );
}

function Rooms(): React.ReactElement {
  return (
    <svg className="es-art" viewBox="0 0 238 138" aria-hidden="true" focusable="false">
      <rect className="es-board" x="58" y="8" width="122" height="122" rx="14" />
      {Array.from({ length: 9 }, (_, i) => cell(64 + (i % 3) * 38, 14 + Math.floor(i / 3) * 38))}
      <circle className="es-seat" cx="26" cy="69" r="20" />
      {markX(26, 69, 8)}
      <circle className="es-seat es-open" cx="212" cy="69" r="20" />
      {markO(212, 69, 8.5, 'es-ghost')}
      <circle className="es-ring" cx="212" cy="69" r="20" />
    </svg>
  );
}

const ART: Record<EmptyKind, () => React.ReactElement> = { replays: Replays, friends: Friends, rooms: Rooms };

/** Decorative: hidden from assistive technology. Motion lives in globals.css. */
export function EmptyIllustration({ kind }: { kind: EmptyKind }): React.ReactElement {
  const Art = ART[kind];
  return <Art />;
}
