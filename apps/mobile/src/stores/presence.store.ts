// Who of my friends is online, and my own presence while the app is open.
import { AppState } from 'react-native';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { FriendOnlineStatus } from '../types/friends.types';
import { supabaseService } from '../services/supabase.service';
import { MAX_WATCHED_FRIENDS } from '../utils/presence';

interface PresenceStore {
  /** Known status of friends, by user id. */
  presence: Record<string, FriendOnlineStatus>;
  /** Grows every time a friendship changes, so that lists on screen read again. */
  changes: number;
  /** Shares my presence and follows my friends' until the returned function is called. */
  follow: (userId: string) => () => void;
}

export const usePresenceStore = create<PresenceStore>()(
  devtools(
    (set, get) => ({
      presence: {},
      changes: 0,

      follow: (userId) => {
        let ended = false;
        let publisher: ReturnType<typeof supabaseService.friends.publishPresence> | null = null;
        const watched = new Map<string, () => void>();
        const setStatus = (id: string, status: FriendOnlineStatus | null): void => {
          const { [id]: _before, ...others } = get().presence;
          set({ presence: status === null ? others : { ...others, [id]: status } });
        };
        const mine = (): 'online' | 'away' => (AppState.currentState === 'background' ? 'away' : 'online');

        const sync = async (): Promise<void> => {
          let ids: string[];
          try {
            ids = (await supabaseService.friends.getFriends(userId)).map((f) => f.profile.id).slice(0, MAX_WATCHED_FRIENDS);
          } catch (err) {
            console.warn('[presence] friends could not be read:', err);
            return;
          }
          if (ended) return;
          // Nobody can see the status of a user without friends.
          if (ids.length === 0) { publisher?.stop(); publisher = null; }
          else if (publisher === null) { publisher = supabaseService.friends.publishPresence(userId); publisher.setStatus(mine()); }
          for (const [id, leave] of [...watched]) {
            if (ids.includes(id)) continue;
            watched.delete(id);
            leave();
            setStatus(id, null);
          }
          for (const id of ids) {
            if (!watched.has(id)) watched.set(id, supabaseService.friends.watchPresence(id, (status) => { if (watched.has(id)) setStatus(id, status); }));
          }
        };

        void sync();
        const stopChanges = supabaseService.friends.subscribeToChanges(userId, () => {
          set({ changes: get().changes + 1 });
          void sync();
        });
        const appState = AppState.addEventListener('change', (state) => {
          if (state === 'inactive') return;
          publisher?.setStatus(mine());
          if (state === 'active') void sync();
        });

        return () => {
          ended = true;
          stopChanges();
          appState.remove();
          publisher?.stop();
          watched.forEach((leave) => leave());
          watched.clear();
          set({ presence: {} });
        };
      },
    }),
    { name: 'MobilePresenceStore' },
  ),
);
