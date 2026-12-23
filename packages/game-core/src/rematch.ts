// Rematch of an online match, the same rules in web, desktop and mobile. Both
// players have to ask for it; the one who played X then starts the new match.
import type { Player } from '@ultimate-tricki/types';

/** What the rival has said since the match ended. */
export type RivalRematch = 'none' | 'asked' | 'left';

/** What the result screen offers. `starting`: both said yes and the match is about to begin. */
export type RematchPhase = 'idle' | 'waiting' | 'silent' | 'invited' | 'starting' | 'left';

/** How long a request waits before the player is told that nobody answers. Older versions never do. */
export const REMATCH_SILENT_MS = 20_000;

export function rematchPhase({ asked, silent, rival }: { asked: boolean; silent: boolean; rival: RivalRematch }): RematchPhase {
  if (rival === 'left') return 'left';
  if (!asked) return rival === 'asked' ? 'invited' : 'idle';
  if (silent) return 'silent';
  return rival === 'asked' ? 'starting' : 'waiting';
}

/** Asking makes sense now; again after a silence, in case the request was lost. */
export function canAskRematch(phase: RematchPhase): boolean {
  return phase === 'idle' || phase === 'invited' || phase === 'silent';
}

/** X moves first, so the sides change on every rematch. */
export function otherSide(side: Player): Player {
  return side === 'X' ? 'O' : 'X';
}

const RETRY_MS = 700;
const MAX_TRIES = 4;

/**
 * Creates the match on the server. Right after a match its row may still be
 * closing (ALREADY_ACTIVE), so that answer is tried again while `stillEmpty`:
 * once a move is on the board the server could no longer follow the match.
 */
export async function startWhenFree(start: () => Promise<void>, stillEmpty: () => boolean, retryMs = RETRY_MS): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await start();
    } catch (err) {
      const message = typeof err === 'object' && err !== null && 'message' in err ? String(err.message) : '';
      if (attempt === MAX_TRIES || !message.includes('ALREADY_ACTIVE')) throw err;
      await new Promise((resolve) => setTimeout(resolve, retryMs));
      if (!stillEmpty()) throw err;
    }
  }
}
