// adminStore.ts — Zustand store for the desktop Admin console
// (openspec admin-console-mvp, design.md D5). Not persisted: every value is
// re-read from the server. `isAdmin` only drives visibility; the admin RPCs
// re-check is_admin() on the server for every read.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type {
  AdminListUsersQuery,
  AdminUsageMetrics,
  AdminUserPage,
  DownloadMetrics,
  GithubReleaseDownloads,
} from '@ultimate-tricki/types';
import { fetchReleaseDownloads } from '@/services/githubReleases.service';
import { supabaseService } from '@/services/supabase.service';

interface AdminState {
  /** null = unknown / signed out / check pending; the Admin section shows only for `true`. */
  isAdmin: boolean | null;
  /** User the current `isAdmin` answer belongs to (guards against stale responses). */
  checkedUserId: string | null;

  usage: AdminUsageMetrics | null;
  usageLoading: boolean;
  usageError: string | null;

  users: AdminUserPage | null;
  usersLoading: boolean;
  usersError: string | null;

  downloads: DownloadMetrics | null;
  /** null while loading or when GitHub counts are unavailable (see `githubUnavailable`). */
  github: GithubReleaseDownloads[] | null;
  githubUnavailable: boolean;
  downloadsLoading: boolean;
  downloadsError: string | null;
}

interface AdminActions {
  /** Re-asks the server for the signed-in user; guests and signed-out users are never admins. */
  refreshIsAdmin: (userId: string | null, isGuest: boolean) => Promise<void>;
  loadUsage: () => Promise<void>;
  loadUsers: (query: AdminListUsersQuery) => Promise<void>;
  /** Supabase click metrics and GitHub counts; a GitHub failure only sets `githubUnavailable`. */
  loadDownloads: (accessToken: string) => Promise<void>;
  reset: () => void;
}

export type AdminStore = AdminState & AdminActions;

const INITIAL: AdminState = {
  isAdmin: null,
  checkedUserId: null,
  usage: null,
  usageLoading: false,
  usageError: null,
  users: null,
  usersLoading: false,
  usersError: null,
  downloads: null,
  github: null,
  githubUnavailable: false,
  downloadsLoading: false,
  downloadsError: null,
};

function extractMessage(err: unknown): string {
  if (err !== null && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

// Latest users request; older responses are dropped so fast typing can't
// overwrite newer results.
let usersRequestSeq = 0;

export const useAdminStore = create<AdminStore>()(
  devtools(
    (set, get) => ({
      ...INITIAL,

      refreshIsAdmin: async (userId, isGuest) => {
        if (userId === null) {
          get().reset();
          return;
        }
        if (get().checkedUserId !== userId) set({ ...INITIAL, checkedUserId: userId });
        if (isGuest) {
          set({ isAdmin: false });
          return;
        }
        let isAdmin = false;
        try {
          isAdmin = await supabaseService.admin.isAdmin();
        } catch {
          isAdmin = false;
        }
        if (get().checkedUserId === userId) set({ isAdmin });
      },

      loadUsage: async () => {
        set({ usageLoading: true, usageError: null });
        try {
          const usage = await supabaseService.admin.usageMetrics();
          set({ usage, usageLoading: false });
        } catch (err) {
          set({ usageLoading: false, usageError: extractMessage(err) });
        }
      },

      loadUsers: async (query) => {
        const seq = ++usersRequestSeq;
        set({ usersLoading: true, usersError: null });
        try {
          const users = await supabaseService.admin.listUsers(query);
          if (seq === usersRequestSeq) set({ users, usersLoading: false });
        } catch (err) {
          if (seq === usersRequestSeq) set({ usersLoading: false, usersError: extractMessage(err) });
        }
      },

      loadDownloads: async (accessToken) => {
        set({ downloadsLoading: true, downloadsError: null, github: null, githubUnavailable: false });
        const [metrics, github] = await Promise.allSettled([
          supabaseService.admin.downloadMetrics(),
          fetchReleaseDownloads(accessToken),
        ]);
        set({
          downloadsLoading: false,
          downloads: metrics.status === 'fulfilled' ? metrics.value : null,
          downloadsError: metrics.status === 'rejected' ? extractMessage(metrics.reason) : null,
          github: github.status === 'fulfilled' ? github.value : null,
          githubUnavailable: github.status === 'rejected',
        });
      },

      reset: () => {
        usersRequestSeq += 1;
        set({ ...INITIAL });
      },
    }),
    { name: 'AdminStore' },
  ),
);
