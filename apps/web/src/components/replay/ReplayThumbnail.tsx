'use client';

// Ported from apps/desktop/src/components/replay/ReplayThumbnail.tsx.
// ReplayThumbnail.tsx — Miniature final macroboard for a saved-replay card.
// While the move log loads, or when it is missing, an empty board is shown
// dimmed in the same footprint so the card layout never shifts. A match whose
// moves are missing shows an icon, not a board that never happened.

import { useTranslation } from 'react-i18next';
import React from 'react';
import { initGame } from '@ultimate-tricki/game-core';
import { Icon } from '@/components/ui';
import { MetaBoard } from '@/components/game/MetaBoard';
import { useReplayThumbnail } from '@/hooks/useReplayThumbnail';

interface ReplayThumbnailProps {
  matchId: string;
  size?: number;
  blueColor: string;
  redColor: string;
}

const EMPTY_BOARD = initGame();

export const ReplayThumbnail = React.memo(function ReplayThumbnail({
  matchId, size = 64, blueColor, redColor,
}: ReplayThumbnailProps): React.ReactElement {
  const { t } = useTranslation();
  const board = useReplayThumbnail(matchId);
  const ready = board !== null && board !== 'unavailable';
  const label = t(board === null ? 'replay.thumbLoading' : ready ? 'replay.thumbReady' : 'replay.thumbUnavailable');

  return (
    <div
      role="img"
      aria-label={label}
      data-state={board === null ? 'loading' : ready ? 'ready' : 'unavailable'}
      style={{
        width: size, height: size, flexShrink: 0, borderRadius: 8,
        border: '1px solid var(--border)', background: 'var(--surface-2)',
        display: 'grid', placeItems: 'center', overflow: 'hidden',
        opacity: ready ? 1 : 0.45,
        transition: 'opacity var(--t-fast) var(--ease)',
      }}
    >
      {board === 'unavailable'
        ? <Icon name="history" size={Math.round(size / 3)} style={{ color: 'var(--text-3)' }} />
        : <MetaBoard game={ready ? board : EMPTY_BOARD} finished={ready} size={size - 6} blueColor={blueColor} redColor={redColor} />}
    </div>
  );
});
