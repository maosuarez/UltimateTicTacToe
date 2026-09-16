// useActiveMatchGuard.ts — blocks navigation to /create or /join while a
// match is already in progress. Adapted from
// apps/desktop/src/hooks/useActiveMatchGuard.ts: desktop derives "active" from
// a dedicated matchStore; web has no such store, so this reads directly off
// gameStore's isActive/gameWinner (a match is "in progress" once started and
// not yet resolved).

import { useState } from 'react';
import { useGameStore } from '@/stores/gameStore';

interface ActiveMatchGuardResult {
  isBlocked: boolean;
  closeBlockedModal: () => void;
}

export function useActiveMatchGuard(): ActiveMatchGuardResult {
  const isActive = useGameStore((s) => s.isActive);
  const gameWinner = useGameStore((s) => s.gameWinner);
  const [dismissed, setDismissed] = useState(false);

  const isInProgress = isActive && gameWinner === null;
  const isBlocked = isInProgress && !dismissed;

  function closeBlockedModal(): void {
    setDismissed(true);
  }

  return { isBlocked, closeBlockedModal };
}
