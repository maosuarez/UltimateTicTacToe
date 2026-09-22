// tournamentStore.ts — the local tournament run, kept at module level so it
// survives leaving the page (the engine cannot be cancelled and keeps running).
//
// `start()` attaches the event listeners BEFORE invoking the command and
// detaches them in `finally` once the command settles — never on component
// unmount — so navigating away and back shows the live state, and a run can
// never leak listeners into the next one.
//
// Only low-frequency data lives here (match started/ended, progress). The
// per-move `tournament-move` events bypass the store entirely: the service
// writes them into `tournamentFrameBuffer`, which the viewer reads on rAF.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { TournamentProgressEvent, TournamentSummary } from '@ultimate-tricki/types';
import { tournamentService } from '@/services/native/tournament.service';
import { tournamentFrameBuffer } from '@/services/tournamentFrameBuffer';
import { describeTournamentError } from '@/utils/tournamentSetup';
import {
  EMPTY_LIVE_TOURNAMENT,
  applyProgressEvent,
  applySummary,
  computeStandings,
} from '@/utils/tournamentLive';
import type { LiveTournament, StandingRow, TournamentParticipantInfo } from '@/utils/tournamentLive';

export type TournamentRunStatus = 'idle' | 'running' | 'finished' | 'error';

/** What `start` needs of a local model; `LocalModel` satisfies it. */
export interface TournamentParticipant extends TournamentParticipantInfo {
  irJson: string;
}

interface TournamentState extends LiveTournament {
  status: TournamentRunStatus;
  /** The models of the current/last run (names as they were at start). */
  participants: TournamentParticipantInfo[];
  standings: StandingRow[];
  /** Set when the command resolves. */
  summary: TournamentSummary | null;
  error: string | null;

  /** No-op while a tournament is running. Never rejects: failures land in `error`. */
  start(models: readonly TournamentParticipant[]): Promise<void>;
  /** Point the fast-forward viewer at another running match. */
  followMatch(matchId: string): void;
  /** Back to the setup screen. No-op while running. */
  reset(): void;
}

const IDLE: Omit<TournamentState, 'start' | 'followMatch' | 'reset'> = {
  ...EMPTY_LIVE_TOURNAMENT,
  status: 'idle',
  participants: [],
  standings: [],
  summary: null,
  error: null,
};

export const useTournamentStore = create<TournamentState>()(
  devtools(
    (set, get) => {
      const onProgress = (ev: TournamentProgressEvent): void => {
        if (ev.status === 'ended') tournamentFrameBuffer.drop(ev.matchId);
        set((s) => {
          const live = applyProgressEvent(s, ev);
          return live === s ? s : { ...live, standings: computeStandings(s.participants, live.matches) };
        });
      };

      return {
        ...IDLE,

        start: async (models) => {
          if (get().status === 'running') return;
          const participants = models.map(({ id, name }) => ({ id, name }));
          set({ ...IDLE, status: 'running', participants, standings: computeStandings(participants, []) });

          let detach: (() => void) | null = null;
          try {
            detach = await tournamentService.subscribe(onProgress);
            const summary = await tournamentService.run(models.map(({ id, irJson }) => ({ id, irJson })));
            set((s) => {
              const live = applySummary(s, summary);
              return { ...live, status: 'finished', summary, standings: computeStandings(s.participants, live.matches) };
            });
          } catch (err) {
            set({ status: 'error', error: describeTournamentError(err), followedMatchId: null });
          } finally {
            detach?.();
          }
        },

        followMatch: (matchId) => {
          const { status, matches } = get();
          if (status !== 'running') return;
          if (matches.some((m) => m.matchId === matchId && m.status === 'running')) set({ followedMatchId: matchId });
        },

        reset: () => {
          if (get().status === 'running') return;
          tournamentFrameBuffer.clear();
          set({ ...IDLE });
        },
      };
    },
    { name: 'TournamentStore' },
  ),
);
