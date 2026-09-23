// desktopRelease.ts — pure helpers to pick the desktop installer for the
// visitor's platform from the latest release (see useLatestRelease).
import type { LatestRelease, ReleaseDownload } from '@/hooks/useLatestRelease';

/** Display names of the platform keys produced by /api/latest-release. */
export const PLATFORM_LABELS: Record<string, string> = {
  'windows-x86_64': 'Windows',
  'darwin-aarch64': 'macOS',
  'linux-x86_64': 'Linux',
};

/** Where every platform's download is listed. */
export const ALL_DOWNLOADS_HREF = '/settings?section=application';

/** The installer for `platform`, or null when the platform is unknown or has no artifact. */
export function downloadForPlatform(release: LatestRelease | null, platform: string | null): ReleaseDownload | null {
  if (release === null || platform === null) return null;
  return release.downloads.find((d) => d.platform === platform) ?? null;
}
