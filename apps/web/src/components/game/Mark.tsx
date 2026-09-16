// Ported from apps/desktop/src/components/ui/Mark.tsx — same SVG marks, driven
// by the shared `--blue`/`--red` design tokens from @ultimate-tricki/ui.
import type { CSSProperties, ReactElement } from 'react';
import type { Player } from '@ultimate-tricki/types';

interface MarkProps {
  player: Player | null;
  size?: number | string;
  dim?: boolean;
  blue?: string;
  red?: string;
}

export function XMark({ size = 48, dim = false, color }: { size?: number | string; dim?: boolean; color?: string }): ReactElement {
  const strokeColor = color ?? 'var(--blue)';
  const style: CSSProperties = { width: size, height: size, opacity: dim ? 0.35 : 1 };
  return (
    <div style={style}>
      <svg viewBox="0 0 48 48" fill="none" stroke={strokeColor} strokeWidth={5} strokeLinecap="round">
        <line x1="12" y1="12" x2="36" y2="36" />
        <line x1="36" y1="12" x2="12" y2="36" />
      </svg>
    </div>
  );
}

export function OMark({ size = 48, dim = false, color }: { size?: number | string; dim?: boolean; color?: string }): ReactElement {
  const strokeColor = color ?? 'var(--red)';
  const style: CSSProperties = { width: size, height: size, opacity: dim ? 0.35 : 1 };
  return (
    <div style={style}>
      <svg viewBox="0 0 48 48" fill="none" stroke={strokeColor} strokeWidth={5} strokeLinecap="round">
        <circle cx="24" cy="24" r="17" />
      </svg>
    </div>
  );
}

export function Mark({ player, size = 48, dim = false, blue, red }: MarkProps): ReactElement | null {
  if (player === 'X') return <XMark size={size} dim={dim} color={blue} />;
  if (player === 'O') return <OMark size={size} dim={dim} color={red} />;
  return null;
}
