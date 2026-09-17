// Human-friendly "latest desktop release" info for display purposes — used by
// both the web Settings > Application page (download links) and the desktop
// Settings > Application page (version comparison text). Not the Tauri
// updater manifest itself — see /api/updater-manifest for that exact shape.
import { NextResponse } from 'next/server';
import { getLatestRelease } from '@/services/github.service';

export async function GET(): Promise<NextResponse> {
  try {
    const release = await getLatestRelease();
    const version = release.tag_name.replace(/^v/, '');

    const downloads = release.assets
      .map((a) => ({
        name: a.name,
        size: a.size,
        platform: guessDirectDownloadPlatform(a.name),
        url: `/api/download-release/${encodeURIComponent(release.tag_name)}/${encodeURIComponent(a.name)}`,
      }))
      .filter((d): d is typeof d & { platform: string } => d.platform !== null);

    return NextResponse.json({
      version,
      tagName: release.tag_name,
      publishedAt: release.published_at,
      notes: release.body,
      downloads,
    });
  } catch (err) {
    console.error('[api/latest-release] failed:', err);
    return NextResponse.json({ error: 'Failed to fetch the latest release' }, { status: 502 });
  }
}

// Classifies the plain, unsigned installers (setup.exe/.dmg/.deb) shown as
// direct-download links on the web page — separate from classifyPlatform,
// which only matches the updater's signed bundle formats.
function guessDirectDownloadPlatform(name: string): string | null {
  if (/setup\.exe$/i.test(name)) return 'windows-x86_64';
  if (/\.dmg$/i.test(name)) return 'darwin-aarch64';
  if (/\.deb$/i.test(name)) return 'linux-x86_64';
  if (/\.AppImage$/i.test(name)) return 'linux-x86_64';
  return null;
}
