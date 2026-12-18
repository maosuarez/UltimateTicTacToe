// tournamentStore.ts — the local tournament run, kept at module level so it
// survives leaving the page (the engine keeps running until it ends or `cancel()`).
//
// `start()` attaches the event listeners BEFORE invoking the command and
// detaches them in `finally` once the command settles — never on component
// unmount — so navigating away and back shows the live state, and a run can
// never leak listeners into the next one.
//
// Only low-frequency data lives here (match started/ended, progress). The
// per-move `tournament-move` events bypass the store entirely: the service
// writes them into `tournamentFrameBuffer`, which the viewer reads on rAF. They
// may skip moves, so the engine metrics use the timings of the `ended` event.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { SERIES_LIMITS } from '@ultimate-tricki/types';
import type {
  CreateOnlineTournamentInput,
  GameState,
  OnlineMatchWinner,
  OnlineTournament,
  OnlineTournamentMatch,
  OnlineTournamentPairing,
  OnlineTournamentParticipant,
  TournamentBusEvent,
  TournamentProgressEvent,
  TournamentSummary,
} from '@ultimate-tricki/types';
import { useMetricsStore } from '@/stores/metricsStore';
import { agentService } from '@/services/native/agent.service';
import { tournamentService } from '@/services/native/tournament.service';
import { supabaseService } from '@/services/supabase.service';
import { openTournamentBus } from '@/services/tournamentBus.service';
import type { TournamentBus } from '@/services/tournamentBus.service';
import { tournamentFrameBuffer } from '@/services/tournamentFrameBuffer';
import { isTauri } from '@/services/transport/localTransport';
import { playPairing } from '@/utils/onlineMatchRunner';
import { gameKey, gamesForNode, isAbsent } from '@/utils/onlineTournamentSchedule';
import { describeOnlineTournamentError, describeTournamentError, onlineErrorCode } from '@/utils/tournamentSetup';
import {
  EMPTY_LIVE_TOURNAMENT,
  applyProgressEvent,
  applySummary,
  computeStandings,
} from '@/utils/tournamentLive';
import type { LiveTournament, StandingRow, TournamentParticipantInfo } from '@/utils/tournamentLive';
import type { MetricsPoint } from '@/utils/tournamentMetrics';

export type TournamentRunStatus = 'idle' | 'running' | 'finished' | 'error';

/** What `start` needs of a local model; `LocalModel` satisfies it. */
export interface TournamentParticipant extends TournamentParticipantInfo {
  irJson: string;
}

interface TournamentState extends LiveTournament {
  status: TournamentRunStatus;
  /** Series length of the current/last run. */
  gamesPerPairing: number;
  /** The models of the current/last run (names as they were at start). */
  participants: TournamentParticipantInfo[];
  standings: StandingRow[];
  /** Set when the command resolves. */
  summary: TournamentSummary | null;
  error: string | null;
  /** A cancellation was requested and the run has not settled yet. */
  cancelling: boolean;

  /**
   * Plays a round-robin of series of `gamesPerPairing` games (SERIES_LIMITS,
   * default 10). No-op while a tournament is running. Never rejects: failures
   * land in `error`.
   */
  start(models: readonly TournamentParticipant[], gamesPerPairing?: number): Promise<void>;
  /** Stops the running tournament; `start` then settles with the completed matches. No-op when not running. */
  cancel(): Promise<void>;
  /** Point the fast-forward viewer at another running match. */
  followMatch(matchId: string): void;
  /** Back to the setup screen. No-op while running. */
  reset(): void;
}

const IDLE: Omit<TournamentState, 'start' | 'cancel' | 'followMatch' | 'reset'> = {
  ...EMPTY_LIVE_TOURNAMENT,
  status: 'idle',
  gamesPerPairing: SERIES_LIMITS.default,
  participants: [],
  standings: [],
  summary: null,
  error: null,
  cancelling: false,
};

export const useTournamentStore = create<TournamentState>()(
  devtools(
    (set, get) => {
      /** Running matches of the current run, for engine metrics: who plays X/O and since when. */
      const running = new Map<string, { x: string; o: string; startedAt: number }>();
      let runs = 0;

      const onProgress = (ev: TournamentProgressEvent): void => {
        if (ev.status === 'started') {
          running.set(ev.matchId, { x: ev.modelXId, o: ev.modelOId, startedAt: Date.now() });
        } else {
          tournamentFrameBuffer.drop(ev.matchId);
          const match = running.get(ev.matchId);
          if (match !== undefined) {
            const metrics = useMetricsStore.getState();
            ev.moveTimingsMs?.x.forEach((ms) => metrics.recordMove(match.x, ms));
            ev.moveTimingsMs?.o.forEach((ms) => metrics.recordMove(match.o, ms));
            metrics.recordTimedOutMoves(match.x, ev.timedOutMoves?.x ?? 0);
            metrics.recordTimedOutMoves(match.o, ev.timedOutMoves?.o ?? 0);
            metrics.recordGame([match.x, match.o], Date.now() - match.startedAt);
          }
          running.delete(ev.matchId);
        }
        set((s) => {
          const live = applyProgressEvent(s, ev);
          return live === s ? s : { ...live, standings: computeStandings(s.participants, live.matches) };
        });
      };

      return {
        ...IDLE,

        start: async (models, gamesPerPairing = SERIES_LIMITS.default) => {
          if (get().status === 'running') return;
          const participants = models.map(({ id, name }) => ({ id, name }));
          set({ ...IDLE, status: 'running', gamesPerPairing, participants, standings: computeStandings(participants, []) });
          running.clear();
          runs += 1;
          useMetricsStore.getState().reset(`local:${runs}`);

          let detach: (() => void) | null = null;
          try {
            detach = await tournamentService.subscribe(onProgress);
            const summary = await tournamentService.run(
              models.map(({ id, irJson }) => ({ id, irJson })),
              gamesPerPairing,
            );
            set((s) => {
              const live = applySummary(s, summary);
              return { ...live, status: 'finished', cancelling: false, summary, standings: computeStandings(s.participants, live.matches) };
            });
          } catch (err) {
            set({ status: 'error', cancelling: false, error: describeTournamentError(err), followedMatchId: null });
          } finally {
            detach?.();
            running.clear();
            useMetricsStore.getState().flush();
          }
        },

        cancel: async () => {
          const { status, tournamentId, cancelling } = get();
          if (status !== 'running' || tournamentId === null || cancelling) return;
          set({ cancelling: true });
          try {
            await tournamentService.cancel(tournamentId);
          } catch {
            // Already finished (the run is about to settle), or the request failed and can be repeated.
            set({ cancelling: false });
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

// ─── Online tournaments ──────────────────────────────────────────────────────
// The distributed runner (openspec/changes/online-tournament-system, design.md
// Decision 2, and tournament-series-and-host-console, Decisions 1 and 3).
// Supabase is only a ledger and a broadcast bus: this node plays the games of
// every series where its agent is X — 100% locally, both sides through the
// native `execute_ast_turn` — streams the moves on the result bus and reports
// each outcome with `report_tournament_match`. Nothing is taken over
// automatically: the host may adopt an absent participant (`takeOver`), after
// which this node also plays all of that participant's pending games. The
// server re-checks the absence; a rejection un-adopts the participant.
// Transient failures are retried with back-off.
//
// Standings are never computed from a node's claim: they come from reported
// games (see computeOnlineStandings). The live board of every running game,
// this node's and everyone else's, is fed from the bus.

/** Delay between moves of the game being watched, so it can be followed on the board. */
const ONLINE_MOVE_DELAY_MS = 150;
/** Soft per-move budget for the native engine. */
const ONLINE_MOVE_DEADLINE_MS = 2_000;
/** Back-off after a runner failure (network, re-sync). */
const RUNNER_RETRY_MS = 5_000;
/** Consecutive runner failures (network, re-sync) tolerated before giving up. */
const RUNNER_MAX_FAILURES = 3;
/** A running game silent on the bus for this long no longer counts as running elsewhere. */
const LIVE_STALE_MS = 30_000;

export type OnlineLobbyStatus = 'idle' | 'loading' | 'ready' | 'error';
export type OnlineRunnerStatus = 'idle' | 'running' | 'waiting' | 'done' | 'error';

/** A game as seen on the result bus. */
export interface OnlineLiveMatch extends OnlineTournamentPairing {
  key: string;
  moves: { sb: number; cell: number }[];
  status: 'running' | 'finished';
  winner: OnlineMatchWinner | null;
  /** Date.now() of the last bus event, to spot nodes that went silent. */
  updatedAt: number;
}

type MatchBusEvent = Exclude<TournamentBusEvent, { type: 'metrics:sample' }>;

interface OnlineTournamentState {
  lobby: OnlineTournament[];
  lobbyStatus: OnlineLobbyStatus;
  lobbyError: string | null;

  myUserId: string | null;
  tournament: OnlineTournament | null;
  /** Roster in entry order. */
  participants: OnlineTournamentParticipant[];
  /** Reported games (the server's record). */
  matches: OnlineTournamentMatch[];
  /** Bus view of games, keyed by gameKey. */
  live: Record<string, OnlineLiveMatch>;
  /** The game the spectator board shows. */
  followedKey: string | null;
  /** Host only: users whose pending games this node runs (see takeOver). */
  adopted: string[];

  runnerStatus: OnlineRunnerStatus;
  runnerError: string | null;
  /** Last failed user action (create/join/start/open/take over), worded for display. */
  actionError: string | null;
  /** True while a create/join/start request is in flight. */
  busy: boolean;

  loadLobby(): Promise<void>;
  /** Creates a room (entering `modelHash` when given) and opens it. Resolves with its id, or null on failure. */
  create(input: CreateOnlineTournamentInput, myUserId: string): Promise<string | null>;
  /** Enters one of the caller's registered models. Resolves true on success. */
  join(tournamentId: string, modelHash: string): Promise<boolean>;
  /** Loads a tournament, subscribes to its rows and bus, and starts the runner when due. */
  open(tournamentId: string, myUserId: string): Promise<void>;
  /** Leaves the tournament view: unsubscribes and abandons any game in progress (it will be re-played). */
  close(): void;
  /** Host only. */
  startTournament(): Promise<void>;
  /** Host only: ends a room that can no longer finish. */
  cancelTournament(): Promise<void>;
  follow(key: string): void;
  /** Plays every game due on this node. No-op when already running or nothing is due. */
  runPairings(): Promise<void>;
  /**
   * Host only: runs all pending games of an absent participant on this node,
   * including games against the host's own entry. No-op for a participant who
   * is not absent (the console hides the action then).
   */
  takeOver(userId: string): void;
  /** Publishes this device's metrics sample on the bus (at most every 2 s). */
  publishMetrics(point: MetricsPoint): void;
  clearActionError(): void;
}

const ONLINE_IDLE = {
  tournament: null,
  participants: [],
  matches: [],
  live: {},
  followedKey: null,
  adopted: [],
  runnerStatus: 'idle',
  runnerError: null,
} satisfies Partial<OnlineTournamentState>;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Keys of the games visibly running on the bus (fresh events only). Pure. */
export function runningGameKeys(live: Readonly<Record<string, OnlineLiveMatch>>, now: number): Set<string> {
  return new Set(
    Object.values(live)
      .filter((l) => l.status === 'running' && now - l.updatedAt < LIVE_STALE_MS)
      .map((l) => l.key),
  );
}

/** Applies one game event of the bus to the live view. Pure. */
export function applyBusEvent(
  live: Record<string, OnlineLiveMatch>,
  followedKey: string | null,
  event: MatchBusEvent,
  now: number,
): { live: Record<string, OnlineLiveMatch>; followedKey: string | null } {
  const { payload } = event;
  const key = gameKey(payload);
  const current = live[key];
  const base = { playerXId: payload.playerXId, playerOId: payload.playerOId, gameIndex: payload.gameIndex, key, updatedAt: now };
  let next: OnlineLiveMatch;

  if (event.type === 'match:started') {
    next = { ...base, moves: [], status: 'running', winner: null };
  } else if (event.type === 'match:move') {
    const moves = current?.status === 'running' ? current.moves : [];
    // Out-of-order or missed moves: keep what we have; `finished` carries the full log.
    if (event.payload.moveNumber !== moves.length + 1) return { live, followedKey };
    next = { ...base, moves: [...moves, event.payload.move], status: 'running', winner: null };
  } else {
    next = { ...base, moves: event.payload.moves, status: 'finished', winner: event.payload.winner };
  }

  const followedFinished = followedKey === null || live[followedKey]?.status !== 'running';
  const nextFollowed = next.status === 'running' && followedFinished && followedKey !== key ? key : (followedKey ?? key);
  return { live: { ...live, [key]: next }, followedKey: nextFollowed };
}

export const useOnlineTournamentStore = create<OnlineTournamentState>()(
  devtools(
    (set, get) => {
      // Non-serializable handles of the open tournament; never in state.
      let bus: TournamentBus | null = null;
      let unsubscribeRows: (() => void) | null = null;
      /** Bumped by open/close: a runner or loader from an older session stops writing. */
      let session = 0;
      /** The session whose runner loop is active; guards against two loops at once. */
      let runnerSession: number | null = null;
      /** Set up on the first open(): an account switch closes the tournament (see below). */
      let unwatchAuth: (() => void) | null = null;

      // The open tournament, its runner and `myUserId` belong to ONE account.
      // Signing out or into another account must not keep playing, reporting
      // or showing "already entered" as the previous user.
      const watchAuth = (): void => {
        if (unwatchAuth !== null) return;
        unwatchAuth = supabaseService.auth.onAuthStateChange((authSession) => {
          const { myUserId } = get();
          if (myUserId !== null && myUserId !== (authSession?.userId ?? null)) get().close();
        });
      };
      const irCache = new Map<string, string>();

      const loadIr = async (modelHash: string): Promise<string> => {
        const cached = irCache.get(modelHash);
        if (cached !== undefined) return cached;
        const { irJson } = await supabaseService.onlineTournaments.getModel(modelHash);
        irCache.set(modelHash, irJson);
        return irJson;
      };

      const refreshTournament = async (id: string, mine: number): Promise<void> => {
        const [tournament, participants, matches] = await Promise.all([
          supabaseService.onlineTournaments.get(id),
          supabaseService.onlineTournaments.listParticipants(id),
          supabaseService.onlineTournaments.listMatches(id),
        ]);
        if (mine !== session) return;
        set({ tournament, participants, matches });
      };

      const upsertParticipant = (p: OnlineTournamentParticipant): void =>
        set((s) => {
          const i = s.participants.findIndex((x) => x.participantId === p.participantId);
          if (i === -1) return { participants: [...s.participants, p] };
          const participants = [...s.participants];
          participants[i] = p;
          return { participants };
        });

      const addMatch = (m: OnlineTournamentMatch): void =>
        set((s) => (s.matches.some((x) => x.matchId === m.matchId) ? s : { matches: [...s.matches, m] }));

      /** A mover through the native engine that records its thinking time for the entry. */
      const timedMover = (participantId: string, irJson: string) => async (state: GameState) => {
        const started = performance.now();
        try {
          return await agentService.executeAstTurn(irJson, state, ONLINE_MOVE_DEADLINE_MS);
        } finally {
          useMetricsStore.getState().recordMove(participantId, performance.now() - started);
        }
      };

      /** The server refused a takeover (the owner is not absent for it): stop running their games. */
      const unadopt = (owner: OnlineTournamentParticipant): void =>
        set((s) => ({
          adopted: s.adopted.filter((u) => u !== owner.userId),
          actionError: `The server did not allow running ${owner.signedBy.display_name}'s games yet: they are not absent.`,
        }));

      /** Plays one game locally and reports it. Returns false when the session ended mid-way. */
      const playOne = async (game: OnlineTournamentPairing, mine: number): Promise<boolean> => {
        const { tournament, participants } = get();
        const x = participants.find((p) => p.participantId === game.playerXId);
        const o = participants.find((p) => p.participantId === game.playerOId);
        if (tournament === null || x === undefined || o === undefined || bus === null) return false;
        const activeBus = bus;
        const key = gameKey(game);
        const cancelled = (): boolean => mine !== session;

        const [irX, irO] = await Promise.all([loadIr(x.modelHash), loadIr(o.modelHash)]);
        if (cancelled()) return false;

        const startedAt = Date.now();
        await activeBus.publishStarted(game).catch(() => undefined);
        const outcome = await playPairing(
          { x: timedMover(x.participantId, irX), o: timedMover(o.participantId, irO) },
          {
            onMove: (_state, move, moveNumber, player) =>
              activeBus.publishMove({ ...game, moveNumber, player, move }).catch(() => undefined),
            cancelled,
            // Only the game being watched is slowed down; the bus spacing still applies to all.
            pause: () => sleep(get().followedKey === key ? ONLINE_MOVE_DELAY_MS : 0),
          },
        );
        if (outcome.kind === 'cancelled') return false;
        useMetricsStore.getState().recordGame([x.participantId, o.participantId], Date.now() - startedAt);

        await activeBus
          .publishFinished({ ...game, winner: outcome.winner, moveCount: outcome.moves.length, moves: outcome.moves })
          .catch(() => undefined);

        try {
          await supabaseService.onlineTournaments.reportMatch({
            tournamentId: tournament.id,
            ...game,
            modelXHash: x.modelHash,
            modelOHash: o.modelHash,
            winner: outcome.winner,
            moveLog: outcome.moves,
          });
        } catch (err) {
          // Another node got there first, or the tournament moved on: re-sync and carry on.
          const code = onlineErrorCode(err);
          if (code !== 'MATCH_ALREADY_REPORTED' && code !== 'NOT_AUTHORIZED_REPORTER' && code !== 'TOURNAMENT_NOT_IN_PROGRESS') {
            throw err;
          }
          if (code === 'NOT_AUTHORIZED_REPORTER' && x.userId !== get().myUserId) unadopt(x);
        }
        if (cancelled()) return false;
        await refreshTournament(tournament.id, mine);
        return mine === session;
      };

      /** One scheduling decision. Resolves true when the runner should stop. */
      const runnerStep = async (mine: number): Promise<boolean> => {
        const s = get();
        if (mine !== session || s.tournament === null || s.myUserId === null) return true;
        if (s.tournament.status !== 'in_progress') {
          set({ runnerStatus: s.tournament.status === 'completed' ? 'done' : 'idle' });
          return true;
        }

        const due = gamesForNode({
          tournament: s.tournament,
          participants: s.participants,
          reported: s.matches,
          runningElsewhere: runningGameKeys(s.live, Date.now()),
          myUserId: s.myUserId,
          adopted: new Set(s.adopted),
        });
        if (due.length === 0) {
          set({ runnerStatus: 'done', runnerError: null });
          return true;
        }
        set({ runnerStatus: 'running', runnerError: null });
        return !(await playOne(due[0], mine));
      };

      return {
        lobby: [],
        lobbyStatus: 'idle',
        lobbyError: null,
        myUserId: null,
        actionError: null,
        busy: false,
        ...ONLINE_IDLE,

        loadLobby: async () => {
          set({ lobbyStatus: 'loading', lobbyError: null });
          try {
            const lobby = await supabaseService.onlineTournaments.list();
            set({ lobby, lobbyStatus: 'ready' });
          } catch (err) {
            set({ lobbyStatus: 'error', lobbyError: describeOnlineTournamentError(err) });
          }
        },

        create: async (input, myUserId) => {
          set({ busy: true, actionError: null });
          try {
            const { tournament } = await supabaseService.onlineTournaments.create(input);
            set({ busy: false });
            await get().open(tournament.id, myUserId);
            return tournament.id;
          } catch (err) {
            set({ busy: false, actionError: describeOnlineTournamentError(err) });
            return null;
          }
        },

        join: async (tournamentId, modelHash) => {
          set({ busy: true, actionError: null });
          try {
            const participant = await supabaseService.onlineTournaments.join(tournamentId, modelHash);
            if (get().tournament?.id === tournamentId) upsertParticipant(participant);
            set({ busy: false });
            return true;
          } catch (err) {
            set({ busy: false, actionError: describeOnlineTournamentError(err) });
            return false;
          }
        },

        open: async (tournamentId, myUserId) => {
          get().close();
          watchAuth();
          const mine = session;
          set({ myUserId, actionError: null });
          useMetricsStore.getState().reset(`online:${tournamentId}`);

          unsubscribeRows = supabaseService.onlineTournaments.subscribeToTournament(tournamentId, {
            onTournamentChange: () => {
              void refreshTournament(tournamentId, mine)
                .then(() => (mine === session ? get().runPairings() : undefined))
                .catch(() => undefined);
            },
            onParticipant: (p) => {
              if (mine === session) upsertParticipant(p);
            },
            onMatch: (m) => {
              if (mine === session) addMatch(m);
            },
          });
          bus = openTournamentBus(
            tournamentId,
            (event) => {
              if (mine !== session) return;
              if (event.type === 'metrics:sample') {
                useMetricsStore.getState().addRemoteSample(event.payload);
                return;
              }
              set((s) => applyBusEvent(s.live, s.followedKey, event, Date.now()));
            },
            // Events naming entries outside the roster are dropped by the bus.
            (participantId) => get().participants.some((p) => p.participantId === participantId),
          );

          try {
            await refreshTournament(tournamentId, mine);
          } catch (err) {
            if (mine === session) set({ actionError: describeOnlineTournamentError(err) });
            return;
          }
          if (mine === session) void get().runPairings();
        },

        close: () => {
          session += 1;
          unsubscribeRows?.();
          unsubscribeRows = null;
          bus?.close();
          bus = null;
          set({ ...ONLINE_IDLE, myUserId: null });
        },

        startTournament: async () => {
          const { tournament } = get();
          if (tournament === null) return;
          const mine = session;
          set({ busy: true, actionError: null });
          try {
            await supabaseService.onlineTournaments.start(tournament.id);
            await refreshTournament(tournament.id, mine);
            set({ busy: false });
            if (mine === session) void get().runPairings();
          } catch (err) {
            set({ busy: false, actionError: describeOnlineTournamentError(err) });
          }
        },

        cancelTournament: async () => {
          const { tournament } = get();
          if (tournament === null) return;
          const mine = session;
          set({ busy: true, actionError: null });
          try {
            await supabaseService.onlineTournaments.cancel(tournament.id);
            await refreshTournament(tournament.id, mine);
            set({ busy: false });
          } catch (err) {
            set({ busy: false, actionError: describeOnlineTournamentError(err) });
          }
        },

        follow: (key) => {
          if (get().live[key] !== undefined) set({ followedKey: key });
        },

        runPairings: async () => {
          const mine = session;
          if (runnerSession === mine) return;
          if (!isTauri()) {
            if (get().tournament?.status === 'in_progress') {
              set({ runnerStatus: 'error', runnerError: 'Online tournament matches run on the desktop application.' });
            }
            return;
          }

          runnerSession = mine;
          let failures = 0;
          try {
            for (;;) {
              try {
                if (await runnerStep(mine)) return;
                failures = 0;
              } catch (err) {
                if (mine !== session) return;
                failures += 1;
                set({ runnerStatus: 'error', runnerError: describeOnlineTournamentError(err) });
                if (failures >= RUNNER_MAX_FAILURES) return;
                // Transient (network) or stale roster: back off, re-sync and try again.
                await sleep(RUNNER_RETRY_MS);
                const id = get().tournament?.id;
                if (mine !== session || id === undefined) return;
                await refreshTournament(id, mine).catch(() => undefined);
              }
            }
          } finally {
            if (runnerSession === mine) runnerSession = null;
          }
        },

        takeOver: (userId) => {
          const { tournament, myUserId, matches, adopted, participants } = get();
          if (tournament === null || myUserId === null || tournament.hostId !== myUserId || userId === myUserId) return;
          if (adopted.includes(userId) || !participants.some((p) => p.userId === userId)) return;
          if (!isAbsent(tournament, matches, userId, Date.now())) return;
          set({ adopted: [...adopted, userId], actionError: null });
          void get().runPairings();
        },

        publishMetrics: (point) => {
          const { participants, myUserId } = get();
          const me = participants.find((p) => p.userId === myUserId);
          if (bus === null || me === undefined) return;
          void bus.publishMetrics({ participantId: me.participantId, ...point }).catch(() => undefined);
        },

        clearActionError: () => set({ actionError: null }),
      };
    },
    { name: 'OnlineTournamentStore' },
  ),
);
