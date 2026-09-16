// React Native re-implementation of apps/web/src/components/game/Mark.tsx —
// same X/O glyphs, drawn with react-native-svg instead of inline DOM <svg>,
// colored from @ultimate-tricki/ui's shared token values (no CSS custom
// properties in RN, so tokens are consumed directly as plain values).
import type { ReactElement } from 'react';
import Svg, { Circle, Line } from 'react-native-svg';
import type { Player } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';

type MarkSize = number | `${number}%`;

interface MarkProps {
  player: Player | null;
  size?: MarkSize;
  dim?: boolean;
  blue?: string;
  red?: string;
}

export function XMark({ size = 48, dim = false, color }: { size?: MarkSize; dim?: boolean; color?: string }): ReactElement {
  const strokeColor = color ?? colors.blue;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" opacity={dim ? 0.35 : 1}>
      <Line x1="12" y1="12" x2="36" y2="36" stroke={strokeColor} strokeWidth={5} strokeLinecap="round" />
      <Line x1="36" y1="12" x2="12" y2="36" stroke={strokeColor} strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

export function OMark({ size = 48, dim = false, color }: { size?: MarkSize; dim?: boolean; color?: string }): ReactElement {
  const strokeColor = color ?? colors.red;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" opacity={dim ? 0.35 : 1}>
      <Circle cx="24" cy="24" r="17" stroke={strokeColor} strokeWidth={5} fill="none" />
    </Svg>
  );
}

export function Mark({ player, size = 48, dim = false, blue, red }: MarkProps): ReactElement | null {
  if (player === 'X') return <XMark size={size} dim={dim} color={blue} />;
  if (player === 'O') return <OMark size={size} dim={dim} color={red} />;
  return null;
}
