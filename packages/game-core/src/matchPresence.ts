import type { MatchTerminationResult } from '@ultimate-tricki/types';

/** How often the app that plays a match tells the server that it is there. The server calls it absent after 25 s. */
export const PRESENCE_BEAT_MS = 10_000;
/** How long a rival may be away before the match is claimed. */
export const ABANDON_GRACE_MS = 30_000;
/** The server can still disagree (OPPONENT_PRESENT) or be out of reach: ask again while the rival is away. */
export const CLAIM_RETRY_MS = 10_000;

export interface MatchPresenceDeps {
  /** Follows the rival's presence; returns a function that stops it. */
  watch: (onLeave: () => void, onReturn: () => void) => () => void;
  touch: () => Promise<void>;
  claim: () => Promise<MatchTerminationResult>;
  isOver: () => boolean;
  onAway: (away: boolean) => void;
  onClaimed: (result: MatchTerminationResult) => void;
}

function isFinished(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'message' in err && String(err.message).includes('MATCH_FINISHED');
}

/**
 * Both halves of an abandonment, the same in the three apps: tells the server
 * that this player is here, and claims the match when the rival is not. The
 * server decides. Returns a function that stops everything.
 */
export function guardMatchPresence({ watch, touch, claim, isOver, onAway, onClaimed }: MatchPresenceDeps): () => void {
  let claimTimer: ReturnType<typeof setTimeout> | null = null;
  // Changes when the rival returns, so that a claim in flight does not schedule another.
  let absence = 0;

  const beat = (): void => {
    // A missed beat is made up by the next one.
    if (!isOver()) touch().catch(() => undefined);
  };
  const cancelClaim = (): void => {
    absence++;
    if (claimTimer !== null) clearTimeout(claimTimer);
    claimTimer = null;
  };
  const claimAfter = (ms: number): void => {
    const mine = absence;
    claimTimer = setTimeout(() => {
      claimTimer = null;
      if (isOver()) return;
      claim().then(onClaimed, (err: unknown) => {
        if (mine === absence && !isFinished(err)) claimAfter(CLAIM_RETRY_MS);
      });
    }, ms);
  };

  beat();
  const beatTimer = setInterval(beat, PRESENCE_BEAT_MS);
  const stopWatching = watch(
    () => {
      onAway(true);
      cancelClaim();
      claimAfter(ABANDON_GRACE_MS);
    },
    () => {
      onAway(false);
      cancelClaim();
    },
  );

  return () => {
    clearInterval(beatTimer);
    cancelClaim();
    onAway(false);
    stopWatching();
  };
}
