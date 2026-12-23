// avatar.store.ts — Saved avatars of other accounts, for the views that only know
// an account id (match, lobby, chat, history). Ids asked for together go in one query.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { supabaseService } from '../services/supabase.service';

interface AvatarStore {
  /** By account id; null: the account never chose one. Missing: not known yet. */
  avatars: Record<string, string | null>;
  request: (userId: string) => void;
  /** Keeps the avatar the user has just saved. */
  remember: (userId: string, avatarUrl: string | null) => void;
}

const pending = new Set<string>();
let scheduled = false;

export const useAvatarStore = create<AvatarStore>()(
  devtools(
    (set, get) => ({
      avatars: {},

      request: (userId) => {
        if (userId in get().avatars || pending.has(userId)) return;
        pending.add(userId);
        if (scheduled) return;
        scheduled = true;
        queueMicrotask(() => {
          scheduled = false;
          const ids = [...pending];
          void (async () => {
            try {
              const found = await supabaseService.profile.getAvatars(ids);
              // What was saved meanwhile is newer than this answer.
              set((s) => ({ avatars: { ...found, ...s.avatars } }));
            } catch {
              // The initials stay; the next view that needs them asks again.
            } finally {
              ids.forEach((id) => pending.delete(id));
            }
          })();
        });
      },

      remember: (userId, avatarUrl) => set((s) => ({ avatars: { ...s.avatars, [userId]: avatarUrl } })),
    }),
    { name: 'avatar-store' },
  ),
);
