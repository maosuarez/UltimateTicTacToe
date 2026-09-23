// github.service.ts — server-only GitHub Releases access, backing the
// desktop app's auto-updater and web's "download desktop app" links.
//
// The repo (maosuarez/UltimateTicTacToe) is private, so the GitHub REST API
// requires authentication even to read release metadata — a plain client
// (browser or the shipped desktop binary) can't call it directly, and a
// GitHub token must never be embedded in a distributed binary or the public
// JS bundle. Every call here runs server-side (Next.js Route Handlers only)
// using GITHUB_TOKEN, and the routes that consume this module return only
// the safe subset of data the client needs.
//
// Required env vars (server-only, no NEXT_PUBLIC_ prefix):
//   GITHUB_TOKEN — fine-grained PAT scoped to this repo, `Contents: Read-only`.
//   GITHUB_REPO  — "owner/repo", e.g. "maosuarez/UltimateTicTacToe".

import type { GithubReleaseDownloads } from '@ultimate-tricki/types';

const GITHUB_API = 'https://api.github.com';

function repoSlug(): string {
  const repo = process.env.GITHUB_REPO;
  if (!repo) throw new Error('GITHUB_REPO environment variable is missing');
  return repo;
}

function authHeaders(): HeadersInit {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN environment variable is missing');
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export interface GithubReleaseAsset {
  id: number;
  name: string;
  size: number;
  download_count: number;
}

export interface GithubRelease {
  tag_name: string;
  name: string;
  html_url: string;
  published_at: string;
  body: string | null;
  assets: GithubReleaseAsset[];
}

export async function getLatestRelease(): Promise<GithubRelease> {
  const res = await fetch(`${GITHUB_API}/repos/${repoSlug()}/releases/latest`, {
    headers: authHeaders(),
    next: { revalidate: 300 }, // 5 min cache — avoid hammering the GitHub API
  });
  if (!res.ok) {
    throw new Error(`GitHub releases/latest failed: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as GithubRelease;
}

/** Every release (first 100, newest first) — used for the admin download counts. */
export async function listReleases(): Promise<GithubRelease[]> {
  const res = await fetch(`${GITHUB_API}/repos/${repoSlug()}/releases?per_page=100`, {
    headers: authHeaders(),
    next: { revalidate: 300 },
  });
  if (!res.ok) {
    throw new Error(`GitHub releases failed: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as GithubRelease[];
}

/** Per-release asset download counts and their sum, in the order given. */
export function summarizeReleaseDownloads(releases: GithubRelease[]): GithubReleaseDownloads[] {
  return releases.map((r) => {
    const assets = r.assets.map((a) => ({ name: a.name, downloads: a.download_count }));
    return {
      tag: r.tag_name,
      name: r.name || r.tag_name,
      publishedAt: r.published_at,
      assets,
      total: assets.reduce((sum, a) => sum + a.downloads, 0),
    };
  });
}

export async function getReleaseByTag(tag: string): Promise<GithubRelease> {
  const res = await fetch(`${GITHUB_API}/repos/${repoSlug()}/releases/tags/${encodeURIComponent(tag)}`, {
    headers: authHeaders(),
    next: { revalidate: 300 },
  });
  if (!res.ok) {
    throw new Error(`GitHub releases/tags/${tag} failed: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as GithubRelease;
}

/**
 * Resolves an asset's short-lived signed download URL. GitHub's asset
 * endpoint responds with a 302 to that URL when asked for the raw content
 * (`Accept: application/octet-stream`) instead of returning JSON metadata.
 */
export async function resolveAssetDownloadUrl(assetId: number): Promise<string> {
  const res = await fetch(`${GITHUB_API}/repos/${repoSlug()}/releases/assets/${assetId}`, {
    headers: { ...authHeaders(), Accept: 'application/octet-stream' },
    redirect: 'manual',
  });
  const location = res.headers.get('location');
  if (!location) {
    throw new Error(`GitHub did not return a redirect for asset ${assetId} (status ${res.status})`);
  }
  return location;
}

/** Downloads a small text asset's content (used for the `.sig` signature files). */
export async function fetchAssetText(assetId: number): Promise<string> {
  const url = await resolveAssetDownloadUrl(assetId);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download asset ${assetId}: ${res.status}`);
  }
  return (await res.text()).trim();
}

// ─── Tauri updater platform mapping ───────────────────────────────────────────
//
// Tauri only signs its *updater-format* bundles when `bundle.createUpdaterArtifacts`
// is on: NSIS installers become a companion `.nsis.zip` + `.sig` (Windows), the
// `.app` bundle becomes `.app.tar.gz` + `.sig` (macOS), and Linux's AppImage is
// signed directly (`.AppImage.sig`). Matching by `.sig` suffix — rather than
// hardcoding exact filenames — keeps this robust to Tauri's naming across
// versions; only the classification patterns below need to track its bundle
// format names. GitHub's `macos-latest` runners are Apple Silicon (arm64) as of
// this writing, and release.yml doesn't cross-compile, so the mac build only
// ever produces `darwin-aarch64`. Verify these patterns against the first real
// release produced by an updated CI run and adjust here if Tauri's actual
// output differs.
const PLATFORM_PATTERNS: { platform: string; test: (name: string) => boolean }[] = [
  // Tauri v2 signs the NSIS `setup.exe` directly (no `.nsis.zip`), so match both.
  { platform: 'windows-x86_64', test: (n) => /(?:\.nsis\.zip|\.exe)$/i.test(n) },
  { platform: 'darwin-aarch64', test: (n) => /\.app\.tar\.gz$/i.test(n) },
  { platform: 'linux-x86_64', test: (n) => /\.AppImage$/i.test(n) },
];

export function classifyPlatform(assetName: string): string | null {
  return PLATFORM_PATTERNS.find((p) => p.test(assetName))?.platform ?? null;
}
