// One account, one online match at a time, on one device at a time. The same rules
// in web, desktop and mobile.

/** Sent on the match's topic by the device that plays it, for the other devices of the same account. */
export interface SessionMsg {
  type: 'session';
  userId: string;
  /** When this device started or took the match, in its own clock. */
  since: number;
  /** The player just chose this device. */
  takeover?: boolean;
}

/** Sent in a room when the match cannot be played: against oneself, or with a match already in progress. */
export interface RoomRefusedMsg {
  type: 'room_refused';
  reason: 'self' | 'busy';
  /** The only player it is for; nobody means everybody. */
  playerId?: string;
}

/** How often an idle app asks whether the account is playing somewhere else. */
export const LIVE_MATCH_POLL_MS = 30_000;

export function isSameAccount(a: string | null | undefined, b: string | null | undefined): boolean {
  return typeof a === 'string' && a !== '' && a === b;
}

/**
 * What a device that is playing does when another one speaks for the match. `yield`: stop
 * here, it goes on there. `claim`: the other one is late (it was asleep), so tell it.
 */
export function answerSession(msg: SessionMsg, mine: { userId: string | null; since: number }): 'yield' | 'claim' | 'ignore' {
  if (!isSameAccount(msg.userId, mine.userId)) return 'ignore';
  if (msg.takeover === true || msg.since > mine.since) return 'yield';
  return msg.since < mine.since ? 'claim' : 'ignore';
}

/** The server did not create the match because one of the players is in another. */
export function isAlreadyPlaying(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'message' in err && String(err.message).includes('ALREADY_ACTIVE');
}

/** Public rooms somebody can join: never their own, opened on another device. */
export function joinableRooms<R extends { hostId?: string | null }>(rooms: R[], myUserId: string | null | undefined): R[] {
  return rooms.filter((r) => !isSameAccount(r.hostId, myUserId));
}
