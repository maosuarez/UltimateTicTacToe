// useAppUpdater.ts — wraps @tauri-apps/plugin-updater for Settings >
// Application. `check()` polls the manifest endpoint configured in
// tauri.conf.json's plugins.updater.endpoints (apps/web's
// /api/updater-manifest, which builds the manifest from the latest GitHub
// release each request); `downloadAndInstall` fetches and applies the
// signed update in place, and relaunch() restarts into the new version.
import { useCallback, useEffect, useRef, useState } from 'react';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { getVersion } from '@tauri-apps/api/app';

export type UpdateStatus = 'checking' | 'up-to-date' | 'available' | 'downloading' | 'ready' | 'error';

interface UpdaterState {
  status: UpdateStatus;
  currentVersion: string | null;
  latestVersion: string | null;
  notes: string | null;
  progress: number | null;
  error: string | null;
  checkForUpdate: () => Promise<void>;
  installUpdate: () => Promise<void>;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function useAppUpdater(): UpdaterState {
  const [status, setStatus] = useState<UpdateStatus>('checking');
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const updateRef = useRef<Update | null>(null);

  useEffect(() => {
    void getVersion().then(setCurrentVersion);
  }, []);

  const checkForUpdate = useCallback(async (): Promise<void> => {
    setStatus('checking');
    setError(null);
    try {
      const update = await check();
      if (update) {
        updateRef.current = update;
        setLatestVersion(update.version);
        setNotes(update.body ?? null);
        setStatus('available');
      } else {
        updateRef.current = null;
        setLatestVersion(null);
        setStatus('up-to-date');
      }
    } catch (err) {
      setError(errorMessage(err));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void checkForUpdate();
  }, [checkForUpdate]);

  const installUpdate = useCallback(async (): Promise<void> => {
    const update = updateRef.current;
    if (!update) return;

    setStatus('downloading');
    setProgress(0);
    setError(null);

    try {
      let downloaded = 0;
      let total = 0;
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          total = event.data.contentLength ?? 0;
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          setProgress(total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : null);
        } else if (event.event === 'Finished') {
          setProgress(100);
        }
      });
      setStatus('ready');
      await relaunch();
    } catch (err) {
      setError(errorMessage(err));
      setStatus('error');
    }
  }, []);

  return { status, currentVersion, latestVersion, notes, progress, error, checkForUpdate, installUpdate };
}
