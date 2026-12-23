// React Native re-implementation of apps/web/src/components/game/Mark.tsx —
// same X/O glyphs, drawn with react-native-svg instead of inline DOM <svg>,
// in the colors the player chose.
import type { ReactElement } from 'react';
import Svg, { Circle, Line } from 'react-native-svg';
import type { Player } from '@ultimate-tricki/types';
import { usePlayerTones } from '../../theme/playerTones';

type MarkSize = number | `${number}%`;

interface MarkProps {
  player: Player | null;
  size?: MarkSize;
  dim?: boolean;
}

export function XMark({ size = 48, dim = false }: { size?: MarkSize; dim?: boolean }): ReactElement {
  const strokeColor = usePlayerTones().X.main;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" opacity={dim ? 0.35 : 1}>
      <Line x1="12" y1="12" x2="36" y2="36" stroke={strokeColor} strokeWidth={5} strokeLinecap="round" />
      <Line x1="36" y1="12" x2="12" y2="36" stroke={strokeColor} strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

export function OMark({ size = 48, dim = false }: { size?: MarkSize; dim?: boolean }): ReactElement {
  const strokeColor = usePlayerTones().O.main;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" opacity={dim ? 0.35 : 1}>
      <Circle cx="24" cy="24" r="17" stroke={strokeColor} strokeWidth={5} fill="none" />
    </Svg>
  );
}

export function Mark({ player, size = 48, dim = false }: MarkProps): ReactElement | null {
  if (player === 'X') return <XMark size={size} dim={dim} />;
  if (player === 'O') return <OMark size={size} dim={dim} />;
  return null;
}
