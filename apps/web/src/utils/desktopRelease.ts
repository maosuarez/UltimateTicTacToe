// desktopRelease.ts — pure helpers to pick the desktop installer for the
// visitor's platform from the latest release (see useLatestRelease).
import type { DownloadPlatform } from '@ultimate-tricki/types';
import type { LatestRelease, ReleaseDownload } from '@/hooks/useLatestRelease';

/** Display names of the platform keys produced by /api/latest-release. */
export const PLATFORM_LABELS: Record<string, string> = {
  'windows-x86_64': 'Windows',
  'darwin-aarch64': 'macOS',
  'linux-x86_64': 'Linux',
};

/** Platform recorded in a download event for each platform key; null for unknown keys. */
const EVENT_PLATFORMS: Record<string, DownloadPlatform> = {
  'windows-x86_64': 'windows',
  'darwin-aarch64': 'macos',
  'linux-x86_64': 'linux',
};

export function downloadEventPlatform(platform: string): DownloadPlatform | null {
  return EVENT_PLATFORMS[platform] ?? null;
}

/** Where every platform's download is listed. */
export const ALL_DOWNLOADS_HREF = '/settings?section=application';

/** The installer for `platform`, or null when the platform is unknown or has no artifact. */
export function downloadForPlatform(release: LatestRelease | null, platform: string | null): ReleaseDownload | null {
  if (release === null || platform === null) return null;
  return release.downloads.find((d) => d.platform === platform) ?? null;
}

// ─── Direct-download classification (used by /api/latest-release) ─────────────
//
// Browsers block or flag direct downloads of unsigned installers (.exe, .dmg,
// .deb, .AppImage), so the release also ships compressed copies (`*-setup.zip`,
// `*.dmg.zip`, `*.deb.tar.gz`, `*.AppImage.tar.gz`) and the web offers those
// instead. The raw files stay in the release for tauri-plugin-updater.

const ARCHIVE_EXT = /\.(?:zip|tar\.gz)$/i;
/** Updater-only bundles (see classifyPlatform), never offered as direct downloads. */
const UPDATER_BUNDLE = /\.(?:nsis\.zip|app\.tar\.gz)$/i;

/** Platform key of a direct-download installer (raw or compressed), or null for any other asset. */
export function guessDirectDownloadPlatform(name: string): string | null {
  if (UPDATER_BUNDLE.test(name)) return null;
  const inner = name.replace(ARCHIVE_EXT, '');
  if (/setup(?:\.exe)?$/i.test(inner)) return 'windows-x86_64';
  if (/\.dmg$/i.test(inner)) return 'darwin-aarch64';
  if (/\.(?:deb|AppImage)$/i.test(inner)) return 'linux-x86_64';
  return null;
}

// `X-setup.exe` pairs with `X-setup.zip`; every other installer keeps its
// extension inside the archive name (`X.dmg` ↔ `X.dmg.zip`).
const installerKey = (name: string): string => name.replace(ARCHIVE_EXT, '').replace(/\.exe$/i, '');

/** Drops each raw installer that also has a compressed copy in the list. */
export function preferCompressedDownloads<T extends { name: string }>(downloads: T[]): T[] {
  const compressed = new Set(downloads.filter((d) => ARCHIVE_EXT.test(d.name)).map((d) => installerKey(d.name)));
  return downloads.filter((d) => ARCHIVE_EXT.test(d.name) || !compressed.has(installerKey(d.name)));
}
