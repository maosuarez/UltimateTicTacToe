export type RatingResult =
  | { status: 'waiting' }
  /** The wait gave up or the match is unknown: nothing true can be shown. */
  | { status: 'unavailable' }
  | { status: 'unrated' }
  | { status: 'rated'; change: number; newRating: number | null };

export interface StoredRatingFields {
  mode: string;
  playerXId: string | null;
  playerOId: string | null;
  ratingChangeX: number;
  ratingChangeO: number;
}

/** Same rule as public._match_is_rated: online between two distinct registered accounts. */
export function isRatedMatch(match: Pick<StoredRatingFields, 'mode' | 'playerXId' | 'playerOId'>): boolean {
  return match.mode === 'online'
    && match.playerXId !== null
    && match.playerOId !== null
    && match.playerXId !== match.playerOId;
}

/** What the server stored for one side of a finished match. */
export function ratingResultFor(match: StoredRatingFields, side: 'X' | 'O', newRating: number | null): RatingResult {
  if (!isRatedMatch(match)) return { status: 'unrated' };
  return { status: 'rated', change: side === 'X' ? match.ratingChangeX : match.ratingChangeO, newRating };
}

export function formatRatingChange(change: number): string {
  return change > 0 ? `+${change}` : change < 0 ? `-${Math.abs(change)}` : '±0';
}
