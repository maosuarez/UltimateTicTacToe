// Stroke icons drawn with react-native-svg so they look the same on every phone
// (text symbols change with the system font). Paths are copied from
// apps/web/src/components/ui/Icon.tsx; 'chev-l' is the mirror of its 'chev-r'.
import type { FC } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '@ultimate-tricki/ui';

type Shape = { kind: 'path'; d: string; fill?: boolean } | { kind: 'circle'; cx: number; cy: number; r: number } | { kind: 'rect'; x: number; y: number; w: number; h: number; rx: number };

const path = (d: string, fill = false): Shape => ({ kind: 'path', d, fill });

const SHAPES = {
  gamepad: [{ kind: 'rect', x: 2, y: 7, w: 20, h: 11, rx: 5 }, path('M7 12h2M8 11v2M15 11h.01M17 13h.01')],
  edit: [path('M4 20h4L19 9l-4-4L4 16zM13 7l4 4')],
  trophy: [path('M8 4h8v4a4 4 0 11-8 0V4zM6 4H4v3a3 3 0 003 3M18 4h2v3a3 3 0 01-3 3M10 14h4v3l1 3H9l1-3v-3z')],
  users: [{ kind: 'circle', cx: 9, cy: 8, r: 3.5 }, path('M2.5 20a6.5 6.5 0 0113 0M16 8.5a3 3 0 100-6M22 19a5 5 0 00-5-5')],
  history: [path('M12 4a8 8 0 11-7.7 10M4 4v4h4M12 8v5l3 2')],
  user: [{ kind: 'circle', cx: 12, cy: 8, r: 4 }, path('M4 21a8 8 0 0116 0')],
  star: [path('M12 2l3 7 7 .6-5.3 4.7L18 22l-6-3.5L6 22l1.3-7.7L2 9.6 9 9z', true)],
  shield: [path('M12 2l8 4v6c0 5-4 9-8 10-4-1-8-5-8-10V6z')],
  lock: [{ kind: 'rect', x: 4, y: 11, w: 16, h: 10, rx: 2 }, path('M8 11V7a4 4 0 018 0v4')],
  settings: [
    { kind: 'circle', cx: 12, cy: 12, r: 3 },
    path('M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1A2 2 0 113.3 17l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H2a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8L3.2 7A2 2 0 116 4.2l.1.1a1.7 1.7 0 001.8.3h.1A1.7 1.7 0 009 3.1V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1A2 2 0 1120.7 7l-.1.1a1.7 1.7 0 00-.3 1.8v.1a1.7 1.7 0 001.5 1H22a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z'),
  ],
  'chev-r': [path('M9 6l6 6-6 6')],
  'chev-l': [path('M15 6l-6 6 6 6')],
  'arrow-l': [path('M19 12H5M12 19l-7-7 7-7')],
  cpu: [{ kind: 'rect', x: 5, y: 5, w: 14, h: 14, rx: 2 }, { kind: 'rect', x: 9, y: 9, w: 6, h: 6, rx: 0 }, path('M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4')],
  globe: [{ kind: 'circle', cx: 12, cy: 12, r: 9 }, path('M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18')],
  x: [path('M6 6l12 12M18 6L6 18')],
  sliders: [path('M4 7h9M19 7h1M4 17h1M11 17h9'), { kind: 'circle', cx: 16, cy: 7, r: 3 }, { kind: 'circle', cx: 8, cy: 17, r: 3 }],
  chat: [path('M4 5h16v11H10l-5 4v-4H4z')],
  home: [path('M4 11l8-7 8 7v9h-5v-6H9v6H4z')],
  replay: [path('M20 12a8 8 0 11-2.5-5.8M20 3v5h-5')],
  up: [path('M12 20V5M5 12l7-7 7 7')],
  'user-plus': [{ kind: 'circle', cx: 10, cy: 8, r: 4 }, path('M3 21a7 7 0 0114 0M19 8v6M16 11h6')],
  grid: [{ kind: 'rect', x: 4, y: 4, w: 16, h: 16, rx: 2 }, path('M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16')],
  plus: [path('M12 5v14M5 12h14')],
  minus: [path('M5 12h14')],
  bolt: [path('M13 2L4 14h7l-1 8 9-12h-7l1-8z')],
  clock: [{ kind: 'circle', cx: 12, cy: 12, r: 9 }, path('M12 7v5l3 2')],
  infinity: [path('M12 12c-2-2.7-3.6-4-5.5-4a4 4 0 000 8c1.9 0 3.5-1.3 5.5-4zM12 12c2 2.7 3.6 4 5.5 4a4 4 0 000-8c-1.9 0-3.5 1.3-5.5 4z')],
  check: [path('M5 12l5 5L20 7')],
  flag: [path('M6 21V4h12l-3 4 3 4H6')],
  tap: [{ kind: 'circle', cx: 12, cy: 12, r: 8 }, path('M8.5 12.5l2.5 2.5 4.5-5')],
  vibrate: [{ kind: 'rect', x: 8, y: 4, w: 8, h: 16, rx: 2 }, path('M4 9v6M20 9v6')],
  'last-move': [{ kind: 'rect', x: 4, y: 4, w: 16, h: 16, rx: 3 }, { kind: 'circle', cx: 12, cy: 12, r: 2.5 }],
  palette: [{ kind: 'circle', cx: 8.5, cy: 12, r: 5 }, { kind: 'circle', cx: 15.5, cy: 12, r: 5 }],
  motion: [path('M3 8h11M3 12h16M3 16h8')],
  key: [{ kind: 'circle', cx: 8, cy: 15, r: 4 }, path('M11 12l8-8M16 7l3 3')],
  swords: [path('M14.5 4H20v5.5L10 19l-5-5zM4 20l3-3M5 13l6 6')],
  phone: [{ kind: 'rect', x: 6, y: 2, w: 12, h: 20, rx: 2.5 }, path('M11 18h2')],
  menu: [path('M4 6h16M4 12h16M4 18h16')],
  share: [path('M4 12v8h16v-8M16 6l-4-4-4 4M12 2v13')],
  trash: [path('M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5')],
  'log-out': [path('M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9')],
  eye: [path('M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z'), { kind: 'circle', cx: 12, cy: 12, r: 3 }],
  'eye-off': [path('M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zM3 3l18 18')],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof SHAPES;

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  /** Names the icon for screen readers; leave out when the control around it already has a name. */
  label?: string;
}

export const Icon: FC<IconProps> = ({ name, size = 20, color = colors.text, label }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    testID={`icon-${name}`}
    {...(label
      ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
      : { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true })}
  >
    {SHAPES[name].map((s: Shape, i) => {
      if (s.kind === 'circle') return <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} />;
      if (s.kind === 'rect') return <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} />;
      return <Path key={i} d={s.d} fill={s.fill ? color : 'none'} />;
    })}
  </Svg>
);
