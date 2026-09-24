// updater.service.ts — thin transport over @tauri-apps/plugin-updater and
// plugin-process. `check()` polls the manifest endpoint configured in
// tauri.conf.json's plugins.updater.endpoints (apps/web's
// /api/updater-manifest, built from the latest GitHub release);
// `downloadAndInstall` applies the signed update in place and `relaunch()`
// restarts into the new version.
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { getVersion } from '@tauri-apps/api/app';

export interface AvailableUpdate {
  version: string;
  notes: string | null;
  /** Downloads and installs; `onProgress` receives 0–100, or null when the size is unknown. */
  install: (onProgress: (percent: number | null) => void) => Promise<void>;
}

function wrap(update: Update): AvailableUpdate {
  return {
    version: update.version,
    notes: update.body ?? null,
    install: async (onProgress) => {
      let downloaded = 0;
      let total = 0;
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          total = event.data.contentLength ?? 0;
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          onProgress(total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : null);
        } else if (event.event === 'Finished') {
          onProgress(100);
        }
      });
    },
  };
}

/** Resolves to the pending update, or null when already on the latest version. */
export async function checkForUpdate(): Promise<AvailableUpdate | null> {
  const update = await check();
  return update ? wrap(update) : null;
}

export const getCurrentVersion = (): Promise<string> => getVersion();

export const relaunchApp = (): Promise<void> => relaunch();
