import type { OnlineMoveResult, StoredOnlineMove } from '@ultimate-tricki/types';

/** How long to wait for news of the previous move before asking the server anyway; the last one repeats. */
const WAIT_MS = [1000, 2000, 4000] as const;
/** How often the wait looks at what is known. It asks nobody. */
const LOOK_MS = 50;
/** After this the move is given up: the rival's client is not storing its own either. */
export const MOVE_GIVE_UP_MS = 60_000;

const FINAL = ['MATCH_FINISHED', 'TIME_EXPIRED', 'NOT_A_PARTICIPANT'];

function isFinal(err: unknown): boolean {
  if (typeof err !== 'object' || err === null || !('message' in err)) return false;
  const message = String(err.message);
  return FINAL.some((code) => message.includes(code));
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export interface MoveSubmission {
  /** Position of the move in the match, from 1. */
  moveNumber: number;
  /** Moves the server is known to have, from its answers and from the rival's `clock_sync`. */
  storedMoves: () => number;
  submit: () => Promise<OnlineMoveResult>;
}

/**
 * Stores a move on the server. Moves reach the rival through the broker, often before the
 * server has stored them, so an answer can get there ahead of the move it answers and be
 * rejected. It waits for the previous move, and is sent again if it was early all the same
 * or the request failed. The move number makes that safe.
 *
 * Null when the server already had the move. Throws when it could not be stored.
 */
export async function submitMoveInOrder({ moveNumber, storedMoves, submit }: MoveSubmission): Promise<StoredOnlineMove | null> {
  const giveUpAt = Date.now() + MOVE_GIVE_UP_MS;
  for (let attempt = 0; ; attempt++) {
    const wait = WAIT_MS[Math.min(attempt, WAIT_MS.length - 1)] ?? 4000;
    const askAt = Date.now() + wait;
    while (storedMoves() < moveNumber - 1 && Date.now() < askAt) await pause(LOOK_MS);
    let failure: unknown;
    try {
      const result = await submit();
      if (result.ok) return result;
      if (result.moveCount >= moveNumber) return null;
      failure = new Error(`The server is at move ${result.moveCount}, before move ${moveNumber}`);
    } catch (err) {
      if (isFinal(err)) throw err;
      failure = err;
    }
    if (Date.now() + wait > giveUpAt) throw failure;
    // The previous move is there, so this was something else, such as the network.
    if (storedMoves() >= moveNumber - 1) await pause(wait);
  }
}
