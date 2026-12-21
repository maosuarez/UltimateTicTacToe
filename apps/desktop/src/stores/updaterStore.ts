// updaterStore.ts — single source of truth for the desktop auto-updater
// (openspec startup-update-banner). Shared by the startup UpdateBanner and
// Settings > Application so both see the same check/download lifecycle.
// Not persisted: every launch re-checks the manifest.

import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import * as updaterService from '@/services/updater.service';
import type { AvailableUpdate } from '@/services/updater.service';

export type UpdateStatus = 'idle' | 'checking' | 'up-to-date' | 'available' | 'downloading' | 'ready' | 'error';

interface UpdaterState {
  status: UpdateStatus;
  currentVersion: string | null;
  latestVersion: string | null;
  notes: string | null;
  /** 0–100 while downloading; null when not downloading or the size is unknown. */
  progress: number | null;
  error: ErrorKey | null;
  /** Hides the startup banner for the rest of the session only. */
  bannerDismissed: boolean;
}

interface CheckOptions {
  /** Startup checks fail silently (logged, status back to 'idle') instead of surfacing an error. */
  silent?: boolean;
}

interface UpdaterActions {
  loadCurrentVersion: () => Promise<void>;
  checkForUpdate: (options?: CheckOptions) => Promise<void>;
  installUpdate: () => Promise<void>;
  dismissBanner: () => void;
}

// The plugin's Update handle is not serializable, so it lives outside the store state.
let pendingUpdate: AvailableUpdate | null = null;

function failureKey(err: unknown): ErrorKey {
  console.error('[updater] failed:', err);
  return errorKeyOf(err);
}

const initialState: UpdaterState = {
  status: 'idle',
  currentVersion: null,
  latestVersion: null,
  notes: null,
  progress: null,
  error: null,
  bannerDismissed: false,
};

export const useUpdaterStore = create<UpdaterState & UpdaterActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      loadCurrentVersion: async () => {
        if (get().currentVersion !== null) return;
        try {
          set({ currentVersion: await updaterService.getCurrentVersion() });
        } catch (err) {
          console.debug('[updater] getVersion failed:', err);
        }
      },

      checkForUpdate: async ({ silent = false } = {}) => {
        const { status } = get();
        // Never interrupt an in-flight check or an install in progress.
        if (status === 'checking' || status === 'downloading' || status === 'ready') return;
        set({ status: 'checking', error: null });
        try {
          const update = await updaterService.checkForUpdate();
          pendingUpdate = update;
          set(update
            ? { status: 'available', latestVersion: update.version, notes: update.notes }
            : { status: 'up-to-date', latestVersion: null, notes: null });
        } catch (err) {
          pendingUpdate = null;
          if (silent) {
            console.debug('[updater] startup check failed:', err);
            set({ status: 'idle', latestVersion: null, notes: null });
          } else {
            set({ status: 'error', error: failureKey(err), latestVersion: null, notes: null });
          }
        }
      },

      installUpdate: async () => {
        const update = pendingUpdate;
        if (!update || get().status === 'downloading') return;
        set({ status: 'downloading', progress: 0, error: null });
        try {
          await update.install((progress) => set({ progress }));
          set({ status: 'ready', progress: 100 });
          await updaterService.relaunchApp();
        } catch (err) {
          // Keep the handle so the user can retry the same update.
          set({ status: 'error', progress: null, error: failureKey(err) });
        }
      },

      dismissBanner: () => set({ bannerDismissed: true }),
    }),
    { name: 'updater' },
  ),
);

/** Test-only: restore the initial state and drop the pending update handle. */
export function resetUpdaterStore(): void {
  pendingUpdate = null;
  useUpdaterStore.setState(initialState);
}
