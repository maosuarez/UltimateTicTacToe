'use client';

import type { CSSProperties, FC } from 'react';
import type { GameState } from '@ultimate-tricki/types';
import { Mark } from '@/components/ui/Mark';

interface MetaBoardProps {
  game: GameState;
  size?: number;
  blueColor: string;
  redColor: string;
  /** The game is over: no sub-board is highlighted as the active one. */
  finished?: boolean;
}

export const MetaBoard: FC<MetaBoardProps> = ({
  game,
  size = 96,
  blueColor,
  redColor,
  finished = false,
}) => {
  const cellSz = (size - 4) / 3;

  const containerStyle: CSSProperties = {
    width: size,
    height: size,
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 2,
    background: 'var(--border)',
    padding: 1,
    borderRadius: 6,
  };

  return (
    <div style={containerStyle}>
      {game.sb.map((sb, i) => {
        const isActive =
          !finished && game.activeSb === i;

        let cellBg: string;
        if (sb.winner === 'X') {
          cellBg = `color-mix(in srgb, ${blueColor} 18%, transparent)`;
        } else if (sb.winner === 'O') {
          cellBg = `color-mix(in srgb, ${redColor} 18%, transparent)`;
        } else if (sb.winner === 'draw') {
          cellBg = 'var(--card-hi)';
        } else if (isActive) {
          cellBg = 'rgba(59,130,246,.08)';
        } else {
          cellBg = 'var(--surface-2)';
        }

        const cellStyle: CSSProperties = {
          width: cellSz,
          height: cellSz,
          background: cellBg,
          border: isActive ? '1px solid var(--blue)' : '1px solid transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 2,
        };

        return (
          <div key={i} style={cellStyle}>
            {sb.winner && sb.winner !== 'draw' && (
              <Mark
                player={sb.winner}
                size={cellSz * 0.7}
                blue={blueColor}
                red={redColor}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
