// The endpoint tauri-plugin-updater polls (configured in
// apps/desktop/src-tauri/tauri.conf.json's plugins.updater.endpoints). Returns
// the exact shape the plugin expects — see
// https://v2.tauri.app/plugin/updater/#update-server-json-format — built
// dynamically from the latest GitHub release each request rather than a
// static published file, since the release assets (and their `.sig`
// signatures) already live on GitHub and the repo is private.
import { NextResponse } from 'next/server';
import { getLatestRelease, fetchAssetText, classifyPlatform } from '@/services/github.service';

interface UpdaterManifest {
  version: string;
  notes: string;
  pub_date: string;
  platforms: Record<string, { signature: string; url: string }>;
}

export async function GET(): Promise<NextResponse> {
  try {
    const release = await getLatestRelease();
    const version = release.tag_name.replace(/^v/, '');

    const sigAssets = release.assets.filter((a) => a.name.endsWith('.sig'));

    const platformEntries = await Promise.all(
      sigAssets.map(async (sigAsset) => {
        const bundleName = sigAsset.name.replace(/\.sig$/, '');
        const platform = classifyPlatform(bundleName);
        if (!platform) return null;

        const signature = await fetchAssetText(sigAsset.id);
        const url = `https://ultimate-tic-tac-toe-web-eight.vercel.app/api/download-release/${encodeURIComponent(release.tag_name)}/${encodeURIComponent(bundleName)}`;
        return [platform, { signature, url }] as const;
      })
    );

    const platforms: UpdaterManifest['platforms'] = {};
    for (const entry of platformEntries) {
      if (entry) platforms[entry[0]] = entry[1];
    }

    const manifest: UpdaterManifest = {
      version,
      notes: release.body ?? '',
      pub_date: release.published_at,
      platforms,
    };

    return NextResponse.json(manifest);
  } catch (err) {
    console.error('[api/updater-manifest] failed:', err);
    // tauri-plugin-updater treats a non-2xx as "no update available" rather
    // than an error, so a transient GitHub failure fails safe.
    return NextResponse.json({ error: 'Failed to build the updater manifest' }, { status: 502 });
  }
}
