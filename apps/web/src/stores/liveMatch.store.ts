// The online match this account is playing on another device, if any. While there
// is one, nothing else can be started here; it can be continued here instead.
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { supabaseService, isSupabaseConfigured } from '@/services/supabase.service';

const KEY = 'uttt-live-match';

interface LiveMatchStore {
  elsewhere: ActiveMatchSnapshot | null;
  /** The player tried to start another match, so a dialog says why not. */
  asking: boolean;

  setElsewhere: (match: ActiveMatchSnapshot | null) => void;
  /** Asks the server. A failed answer changes nothing. */
  refresh: () => Promise<void>;
  /** True when no match can be started here, by the last answer; a dialog then says why. Games without a network never wait. */
  isBlocked: () => boolean;
  /** The same, asking the server first. */
  blockNewMatch: () => Promise<boolean>;
  closeDialog: () => void;

  /** The match played on this device, which a restart of the app opens again by itself. */
  remember: (matchId: string) => void;
  forget: () => void;
  wasHere: (matchId: string) => Promise<boolean>;
}

const playingHere = (): boolean => useNetworkStore.getState().phase === 'playing';

export const useLiveMatchStore = create<LiveMatchStore>()(
  devtools(
    (set, get) => ({
      elsewhere: null,
      asking: false,

      setElsewhere: (elsewhere) => set(elsewhere === null ? { elsewhere, asking: false } : { elsewhere }),

      refresh: async () => {
        const userId = useUserStore.getState().session?.userId;
        if (userId === undefined || playingHere() || !isSupabaseConfigured()) return get().setElsewhere(null);
        try {
          const match = await supabaseService.matches.getActiveMatch();
          if (useUserStore.getState().session?.userId === userId) get().setElsewhere(playingHere() ? null : match);
        } catch (err) {
          console.warn('[liveMatch] refresh failed:', err);
        }
      },

      isBlocked: () => {
        const blocked = get().elsewhere !== null;
        if (blocked) set({ asking: true });
        return blocked;
      },

      blockNewMatch: async () => {
        await get().refresh();
        return get().isBlocked();
      },

      closeDialog: () => set({ asking: false }),

      remember: (matchId) => { try { localStorage.setItem(KEY, matchId); } catch { /* storage unavailable: it is offered instead of opened */ } },
      forget: () => { try { localStorage.removeItem(KEY); } catch { /* nothing was stored */ } },
      wasHere: (matchId) => {
        try { return Promise.resolve(localStorage.getItem(KEY) === matchId); } catch { return Promise.resolve(false); }
      },
    }),
    { name: 'LiveMatchStore' }
  )
);
