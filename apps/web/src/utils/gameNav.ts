// gameNav.ts — which optional game-nav items (Play / Create / Join / Current
// Lobby) the sidebar shows at each stage of the match lifecycle. Home is
// always shown separately and isn't covered here. Mirrors
// apps/desktop/src/utils/gameNav.ts.

/**
 * Waiting in a lobby → /lobby only; match underway → /play only; match over
 * while still on /play → /play (to review the result); otherwise /create and
 * /join. A finished match is torn down when /play unmounts, since isActive
 * stays true after it ends.
 */
export function visibleGameNavHrefs(
  isActive: boolean,
  gameWinner: unknown,
  roomCode: string | null,
  phase: string,
  pathname: string,
): Set<string> {
  if (roomCode !== null && phase === 'lobby') return new Set(['/lobby']);
  if (isActive && gameWinner === null) return new Set(['/play']);
  if (gameWinner !== null && pathname === '/play') return new Set(['/play']);
  return new Set(['/create', '/join']);
}
