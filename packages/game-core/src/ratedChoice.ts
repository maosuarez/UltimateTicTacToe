/** What a client shows for an online match: only a rated one between two accounts changes ratings. */
export type MatchRating = 'rated' | 'casual';

/** The `rated` field of a message or row. Anything but a boolean (missing, older version, junk) means rated. */
export function ratedFromWire(value: unknown): boolean {
  return typeof value === 'boolean' ? value : true;
}

/** The `guest` field of a message: only a boolean true counts. Absent means an account when there is a userId. */
export function guestFromWire(value: unknown): boolean {
  return value === true;
}

export interface Party {
  userId: string | null;
  /** An anonymous session: it has an id, but no account. */
  guest: boolean;
}

/** True when either player has no account, so no choice can make the match count. */
export function lacksAccount(me: Party, opponent: Party): boolean {
  return me.userId === null || opponent.userId === null || me.guest || opponent.guest;
}

/** Rated or Casual as shown in the lobby, the match and the result. */
export function matchRating(rated: boolean, me: Party, opponent: Party): MatchRating {
  return rated && !lacksAccount(me, opponent) ? 'rated' : 'casual';
}
