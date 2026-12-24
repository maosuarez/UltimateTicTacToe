/** What the history needs of a stored match. */
export interface RatedMatch {
  mode: string;
  playerXId: string | null;
  playerOId: string | null;
  ratingChangeX: number;
  ratingChangeO: number;
  createdAt: string;
  isRated?: boolean;
}

/** The most points a line needs on a small screen. */
const MAX_POINTS = 40;
const RECENT = 10;

export interface RatingHistory {
  /** Rating after each of the latest rated matches, oldest first, with the one before them at the start. */
  points: number[];
  best: number;
  /** Change over the last matches, up to ten. */
  recent: number;
  recentCount: number;
}

/** How a rating got to `current`, going back through the matches; null without rated ones. */
export function ratingHistory(matches: readonly RatedMatch[], userId: string, current: number): RatingHistory | null {
  const rated = matches
    .filter((m) => m.mode === 'online' && m.isRated !== false && (m.playerXId === userId || m.playerOId === userId))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (rated.length === 0) return null;
  const points = [current];
  for (const m of rated) points.unshift(points[0] - (m.playerXId === userId ? m.ratingChangeX : m.ratingChangeO));
  const recentCount = Math.min(RECENT, rated.length);
  return {
    points: points.slice(-MAX_POINTS),
    best: Math.max(...points),
    recent: current - points[points.length - 1 - recentCount],
    recentCount,
  };
}
