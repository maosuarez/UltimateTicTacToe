// gameNav.ts — which optional game-nav items (play/create/join/lobby) the
// sidebar shows at each stage of the match lifecycle. 'home' is always shown
// separately and isn't covered here.

import type { Player, ScreenName } from '@ultimate-tricki/types';

/**
 * Waiting in a lobby → lobby only; match underway → play only; match over
 * while still on the game screen → play (to review the result); otherwise
 * create/join. A finished match is torn down on leaving the game screen
 * (see shouldTeardownFinishedMatch), since isActive stays true after it ends.
 */
export function visibleGameNavKeys(
  isActive: boolean,
  gameWinner: Player | 'draw' | null,
  roomCode: string | null,
  phase: string,
  screen: ScreenName,
): Set<string> {
  if (roomCode !== null && phase === 'lobby') return new Set(['lobby']);
  if (isActive && gameWinner === null) return new Set(['play']);
  if (gameWinner !== null && screen === 'game') return new Set(['play']);
  return new Set(['create', 'join']);
}

/** True when navigating leaves the tournament view during a local run: ask whether to cancel it. */
export function shouldConfirmLeavingTournament(from: ScreenName, target: ScreenName, running: boolean): boolean {
  return running && from === 'tournament' && target !== 'tournament';
}

/** True when navigating to `target` leaves a finished match, which must then be reset. The replay of that match keeps it, so Back finds the board. */
export function shouldTeardownFinishedMatch(target: ScreenName, gameWinner: Player | 'draw' | null): boolean {
  return gameWinner !== null && target !== 'game' && target !== 'replay';
}
