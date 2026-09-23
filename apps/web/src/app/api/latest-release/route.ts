// Human-friendly "latest desktop release" info for display purposes — used by
// both the web Settings > Application page (download links) and the desktop
// Settings > Application page (version comparison text). Not the Tauri
// updater manifest itself — see /api/updater-manifest for that exact shape.
import { NextResponse } from 'next/server';
import { getLatestRelease } from '@/services/github.service';
import { guessDirectDownloadPlatform, preferCompressedDownloads } from '@/utils/desktopRelease';

export async function GET(): Promise<NextResponse> {
  try {
    const release = await getLatestRelease();
    const version = release.tag_name.replace(/^v/, '');

    const candidates = release.assets
      .map((a) => ({
        name: a.name,
        size: a.size,
        platform: guessDirectDownloadPlatform(a.name),
        url: `/api/download-release/${encodeURIComponent(release.tag_name)}/${encodeURIComponent(a.name)}`,
      }))
      .filter((d): d is typeof d & { platform: string } => d.platform !== null);
    const downloads = preferCompressedDownloads(candidates);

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
