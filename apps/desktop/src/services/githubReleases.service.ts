// githubReleases.service.ts
// GitHub release download counts for the Admin console. The releases repo is
// private, so the desktop app cannot call the GitHub API directly: it asks the
// web app's admin-only route (apps/web/src/app/api/admin/release-downloads),
// which reads GitHub with a server-side token after checking is_admin() for the
// caller's Supabase access token. Pure transport: no store access.

import type { GithubAssetDownloads, GithubReleaseDownloads } from '@ultimate-tricki/types';

const webAppUrl = (import.meta.env.VITE_WEB_APP_URL as string | undefined) ?? 'http://localhost:3000';

function toAsset(json: unknown): GithubAssetDownloads | null {
  if (json === null || typeof json !== 'object') return null;
  const a = json as Record<string, unknown>;
  return typeof a.name === 'string' && typeof a.downloads === 'number' ? { name: a.name, downloads: a.downloads } : null;
}

function toRelease(json: unknown): GithubReleaseDownloads | null {
  if (json === null || typeof json !== 'object') return null;
  const r = json as Record<string, unknown>;
  if (typeof r.tag !== 'string' || typeof r.name !== 'string' || typeof r.total !== 'number' || !Array.isArray(r.assets)) {
    return null;
  }
  const assets = r.assets.map(toAsset);
  if (!assets.every((a): a is GithubAssetDownloads => a !== null)) return null;
  return {
    tag: r.tag, name: r.name, total: r.total, assets,
    publishedAt: typeof r.publishedAt === 'string' ? r.publishedAt : null,
  };
}

/** Sum of every asset download across releases. */
export function totalReleaseDownloads(releases: GithubReleaseDownloads[]): number {
  return releases.reduce((sum, r) => sum + r.total, 0);
}

/**
 * Fetches per-release, per-asset download counts. Rejects with an `Error` on
 * any HTTP failure (401/403/502) or unexpected payload; callers treat that as
 * "GitHub counts unavailable".
 */
export async function fetchReleaseDownloads(accessToken: string): Promise<GithubReleaseDownloads[]> {
  const res = await fetch(`${webAppUrl}/api/admin/release-downloads`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`release-downloads failed: ${res.status}`);
  const body: unknown = await res.json();
  const list = body !== null && typeof body === 'object' ? (body as Record<string, unknown>).releases : null;
  if (!Array.isArray(list)) throw new Error('release-downloads returned an unexpected payload');
  const releases = list.map(toRelease);
  if (!releases.every((r): r is GithubReleaseDownloads => r !== null)) {
    throw new Error('release-downloads returned an unexpected payload');
  }
  return releases;
}
