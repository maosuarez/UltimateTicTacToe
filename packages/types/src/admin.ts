// Wire/domain types for the desktop Admin console: the admin RPCs and
// download events in supabase/migrations/20260926000001_admin_console.sql and
// the public GitHub Releases API. See openspec/changes/admin-console-mvp (design.md D2–D5).

/** A count over all time and over the last 30 days. */
export interface AdminCount {
  total: number;
  last30d: number;
}

/** `admin_usage_metrics()`: every number is computed by the server at request time. */
export interface AdminUsageMetrics {
  /** Non-anonymous auth users. */
  registeredUsers: AdminCount;
  /** Anonymous (guest) auth users. */
  guestUsers: AdminCount;
  /** Matches whose result is not `abandoned`. */
  finishedMatches: AdminCount;
  registeredModels: AdminCount;
  /** Local tournament results uploaded. */
  tournamentResults: AdminCount;
  onlineTournaments: AdminCount;
}

/** One row of `admin_list_users(...)`. Never contains email or auth data. */
export interface AdminUserRow {
  userId: string;
  username: string;
  displayName: string | null;
  /** ISO timestamp. */
  createdAt: string;
  rating: number;
  matchesPlayed: number;
  modelsRegistered: number;
}

/** A page of users, newest first, plus the total matching the filter. */
export interface AdminUserPage {
  rows: AdminUserRow[];
  total: number;
}

export interface AdminListUsersQuery {
  /** Case-insensitive username prefix; empty matches everyone. */
  search: string;
  includeGuests: boolean;
  /** Capped at ADMIN_USERS_PAGE_SIZE by client and server. */
  limit: number;
  offset: number;
}

/** Server-side and client-side page size cap for the user list. */
export const ADMIN_USERS_PAGE_SIZE = 50;

export type DownloadPlatform = 'windows' | 'macos' | 'linux';

/** `admin_download_metrics()`: recorded web download clicks. */
export interface DownloadMetrics {
  total: number;
  last30d: number;
  byPlatform: Record<DownloadPlatform, AdminCount>;
}

/** Download count of one asset of a GitHub release. */
export interface GithubAssetDownloads {
  name: string;
  downloads: number;
}

/** Download counts of one GitHub release, summed over its assets. */
export interface GithubReleaseDownloads {
  tag: string;
  name: string;
  /** ISO timestamp, or null for unpublished drafts. */
  publishedAt: string | null;
  assets: GithubAssetDownloads[];
  total: number;
}

/** `error.message` values the admin RPCs raise (the message text is the code). */
export type AdminErrorCode = 'NOT_ADMIN';
