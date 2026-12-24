// ReplayThumbnail.tsx — Miniature final macroboard for a saved-replay card.
// While the move log loads, or when it is missing, an empty board is shown
// dimmed in the same footprint so the card layout never shifts.

import React from 'react';
import { useTranslation } from 'react-i18next';
import { initGame } from '@ultimate-tricki/game-core';
import { MetaBoard } from '@/components/game';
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
  const label = board === null ? t('replay.thumbLoading') : ready ? t('replay.thumbReady') : t('replay.thumbUnavailable');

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
      <MetaBoard game={ready ? board : EMPTY_BOARD} size={size - 6} finished blueColor={blueColor} redColor={redColor} />
    </div>
  );
});
