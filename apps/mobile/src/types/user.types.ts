// user.types.ts — types for auth, profiles, and stats

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  countryCode: string | null;
  bio: string | null;
  rating: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserStats {
  userId: string;
  totalMatches: number;
  wins: number;
  losses: number;
  draws: number;
  winStreak: number;
  bestWinStreak: number;
  totalMoves: number;
  averageMoveTimeMs: number;
  lastMatchAt: string | null;
  updatedAt: string;
}
