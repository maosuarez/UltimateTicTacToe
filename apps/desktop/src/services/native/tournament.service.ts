import { listen } from '@tauri-apps/api/event';
import { SERIES_LIMITS, TOURNAMENT_EVENTS } from '@ultimate-tricki/types';
import type {
  TournamentMatchReplay,
  TournamentModelInput,
  TournamentMoveEvent,
  TournamentProgressEvent,
  TournamentSummary,
} from '@ultimate-tricki/types';
import { getLocalTransport, isTauri } from '@/services/transport/localTransport';
import { tournamentFrameBuffer } from '@/services/tournamentFrameBuffer';

const DESKTOP_ONLY = 'Local tournaments require the desktop application.';

/** Tauri's unlisten functions return a promise at runtime; never let a failing one escape. */
function quietly(unlisten: () => unknown): void {
  try {
    void Promise.resolve(unlisten()).catch(() => undefined);
  } catch {
    // Already unregistered.
  }
}

/**
 * IPC wrapper for the local tournament engine. Components and stores must not
 * call `invoke`/`listen` directly.
 */
export const tournamentService = {
  /**
   * Runs the whole round-robin of series (`gamesPerPairing` games per pair of
   * models) and resolves with the summary once every match is done, or with a
   * `cancelled` one covering the completed matches after `cancel`. Rejects
   * with a string (bad model count, series length outside SERIES_LIMITS,
   * invalid IR, DB failure).
   */
  async run(models: TournamentModelInput[], gamesPerPairing: number = SERIES_LIMITS.default): Promise<TournamentSummary> {
    const summary = await getLocalTransport().invoke<TournamentSummary | undefined>('run_local_tournament', {
      models,
      gamesPerPairing,
    });
    // The browser fallback transport answers unknown commands with `undefined`.
    if (summary === undefined) throw new Error(DESKTOP_ONLY);
    return summary;
  },

  /** Asks a running tournament to stop; `run` then resolves. Rejects with a `CancelTournamentError`. */
  async cancel(tournamentId: string): Promise<void> {
    await getLocalTransport().invoke<void>('cancel_local_tournament', { tournamentId });
  },

  /** Loads the recorded moves of a match; rejects with a string if unknown. */
  async getMatchReplay(matchId: string): Promise<TournamentMatchReplay> {
    const replay = await getLocalTransport().invoke<TournamentMatchReplay | undefined>('get_match_replay', { matchId });
    if (replay === undefined) throw new Error(DESKTOP_ONLY);
    return replay;
  },

  /**
   * Attaches the tournament event listeners and resolves with ONE function that
   * detaches them all (idempotent). Call it BEFORE `run` so no early event is
   * lost, and call the result when `run` settles.
   * `tournament-progress` goes to `onProgress` (a few hundred events in total).
   * `tournament-move` goes straight into `tournamentFrameBuffer`, bypassing any
   * React/Zustand state. The buffer is emptied on attach and on detach.
   */
  async subscribe(onProgress: (event: TournamentProgressEvent) => void): Promise<() => void> {
    if (!isTauri()) throw new Error(DESKTOP_ONLY);
    tournamentFrameBuffer.clear();

    const offProgress = await listen<TournamentProgressEvent>(TOURNAMENT_EVENTS.progress, (e) => onProgress(e.payload));
    let offMove: () => unknown;
    try {
      offMove = await listen<TournamentMoveEvent>(TOURNAMENT_EVENTS.move, (e) => {
        tournamentFrameBuffer.push(e.payload);
      });
    } catch (err) {
      quietly(offProgress);
      throw err;
    }

    let detached = false;
    return () => {
      if (detached) return;
      detached = true;
      quietly(offProgress);
      quietly(offMove);
      tournamentFrameBuffer.clear();
    };
  },
};
