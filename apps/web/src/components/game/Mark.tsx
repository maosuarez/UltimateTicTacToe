// Ported from apps/desktop/src/components/ui/Mark.tsx — same SVG marks, driven
// by the shared `--blue`/`--red` design tokens from @ultimate-tricki/ui.
import type { CSSProperties, ReactElement } from 'react';
import type { Player } from '@ultimate-tricki/types';

interface MarkProps {
  player: Player | null;
  size?: number | string;
  animate?: boolean;
  dim?: boolean;
  blue?: string;
  red?: string;
}

export function XMark({ size = 48, animate = false, dim = false, color }: { size?: number | string; animate?: boolean; dim?: boolean; color?: string }): ReactElement {
  const len = 33.94;
  const strokeColor = color ?? 'var(--blue)';
  const style: CSSProperties = { width: size, height: size, opacity: dim ? 0.35 : 1 };

  const lineStyle: CSSProperties = animate
    ? {
        strokeDasharray: len,
        strokeDashoffset: 0,
        animation: `mark-draw 260ms cubic-bezier(.22,.61,.36,1) forwards`,
      }
    : {};

  return (
    <div className="mark" style={style}>
      <svg viewBox="0 0 48 48" fill="none" stroke={strokeColor} strokeWidth={5} strokeLinecap="round">
        <line
          x1="12" y1="12" x2="36" y2="36"
          style={animate ? { ...lineStyle, ['--len' as string]: len } : undefined}
        />
        <line
          x1="36" y1="12" x2="12" y2="36"
          style={animate ? { ...lineStyle, animationDelay: '60ms', ['--len' as string]: len } : undefined}
        />
      </svg>
    </div>
  );
}

export function OMark({ size = 48, animate = false, dim = false, color }: { size?: number | string; animate?: boolean; dim?: boolean; color?: string }): ReactElement {
  const circumference = 2 * Math.PI * 17;
  const strokeColor = color ?? 'var(--red)';
  const style: CSSProperties = { width: size, height: size, opacity: dim ? 0.35 : 1 };

  const circleStyle: CSSProperties = animate
    ? {
        strokeDasharray: circumference,
        strokeDashoffset: 0,
        animation: `mark-draw 300ms cubic-bezier(.22,.61,.36,1) forwards`,
        ['--len' as string]: circumference,
      }
    : {};

  return (
    <div className="mark" style={style}>
      <svg viewBox="0 0 48 48" fill="none" stroke={strokeColor} strokeWidth={5} strokeLinecap="round">
        <circle cx="24" cy="24" r="17" style={animate ? circleStyle : undefined} />
      </svg>
    </div>
  );
}

export function Mark({ player, size = 48, animate = false, dim = false, blue, red }: MarkProps): ReactElement | null {
  if (player === 'X') return <XMark size={size} animate={animate} dim={dim} color={blue} />;
  if (player === 'O') return <OMark size={size} animate={animate} dim={dim} color={red} />;
  return null;
}
