// Proxies a single release asset's download without ever handing the client
// a GitHub credential: the private repo's asset endpoint requires auth to
// resolve, but the signed URL GitHub hands back is a short-lived, unauthenticated
// CDN link — so this route resolves it server-side (with GITHUB_TOKEN) and
// redirects the client straight to it, streaming nothing through our own
// server. Used both by the desktop updater's downloadAndInstall (its `url`
// field in the manifest points here) and by the manual download buttons on
// the web Settings page.
import { NextResponse } from 'next/server';
import { getReleaseByTag, resolveAssetDownloadUrl } from '@/services/github.service';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ tag: string; asset: string }> }
): Promise<NextResponse> {
  const { tag, asset } = await params;

  try {
    const release = await getReleaseByTag(decodeURIComponent(tag));
    const match = release.assets.find((a) => a.name === decodeURIComponent(asset));
    if (!match) {
      return NextResponse.json({ error: `Asset "${asset}" not found in release ${tag}` }, { status: 404 });
    }

    const signedUrl = await resolveAssetDownloadUrl(match.id);
    return NextResponse.redirect(signedUrl, { status: 302 });
  } catch (err) {
    console.error(`[api/download-release] failed for ${tag}/${asset}:`, err);
    return NextResponse.json({ error: 'Failed to resolve the download' }, { status: 502 });
  }
}
