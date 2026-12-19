import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashMoves } from '@ultimate-tricki/game-core';
import { BUDGET_VERSION } from '@ultimate-tricki/types';
import type {
  GameVerificationStatus,
  SubmitGameVerificationInput,
  OnlineTournament,
  OnlineTournamentMatch,
  OnlineTournamentPairing,
  OnlineTournamentParticipant,
  ReportTournamentMatchInput,
} from '@ultimate-tricki/types';

const api = {
  get: vi.fn(),
  listParticipants: vi.fn(),
  listMatches: vi.fn(),
  getModel: vi.fn(),
  reportMatch: vi.fn(),
  start: vi.fn(),
  submitVerification: vi.fn(),
  settle: vi.fn(),
  subscribeToTournament: vi.fn(() => () => undefined),
};
let authListener: (session: { userId: string } | null) => void = () => undefined;
const auth = {
  onAuthStateChange: vi.fn((cb: typeof authListener) => {
    authListener = cb;
    return () => undefined;
  }),
};
vi.mock('@/services/supabase.service', () => ({ supabaseService: { onlineTournaments: api, auth } }));

const bus = { publishStarted: vi.fn(), publishMove: vi.fn(), publishFinished: vi.fn(), publishMetrics: vi.fn(), close: vi.fn() };
let busArgs: { onEvent: (e: unknown) => void; isKnownEntry: (id: string) => boolean } | null = null;
vi.mock('@/services/tournamentBus.service', () => ({
  openTournamentBus: (_id: string, onEvent: (e: unknown) => void, isKnownEntry: (id: string) => boolean) => {
    busArgs = { onEvent, isKnownEntry };
    return bus;
  },
}));

const executeAstTurn = vi.fn();
vi.mock('@/services/native/agent.service', () => ({ agentService: { executeAstTurn: (...a: unknown[]) => executeAstTurn(...a) } }));

let tauri = true;
vi.mock('@/services/transport/localTransport', () => ({
  isTauri: () => tauri,
  getLocalTransport: () => ({ isNative: tauri, invoke: vi.fn() }),
}));

// The match loop has its own tests; here it just returns a fixed result after
// calling both movers once, so the test can check which IR each side got.
const playPairing = vi.fn();
vi.mock('@/utils/onlineMatchRunner', () => ({ playPairing: (...a: unknown[]) => playPairing(...a) }));

const { useOnlineTournamentStore, applyBusEvent } = await import('@/stores/tournamentStore');
const { useMetricsStore } = await import('@/stores/metricsStore');
const { buildSeriesSchedule, computeOnlineStandings, gameKey } = await import('@/utils/onlineTournamentSchedule');
const { deriveGameSeed } = await import('@/utils/onlineVerification');
const store = () => useOnlineTournamentStore.getState();
const MIN = 60_000;

const entry = (id: string, userId: string): OnlineTournamentParticipant => ({
  participantId: id, tournamentId: 't', userId, modelHash: id.repeat(64), modelName: id,
  signedBy: { user_id: userId, display_name: userId }, wins: 0, losses: 0, draws: 0, registeredAt: '',
});
const roster = [entry('a', 'host'), entry('b', 'me'), entry('c', 'u3')];
const running: OnlineTournament = {
  id: 't', title: 'Cup', hostId: 'host', maxParticipants: 4, isPublic: true, gamesPerPairing: 10, absenceTimeoutMinutes: 5,
  status: 'in_progress', championParticipantId: null, participantCount: 3, entrantUserIds: [], createdAt: '',
  startedAt: new Date().toISOString(), completedAt: null,
};
type Played = OnlineTournamentPairing & Pick<ReportTournamentMatchInput, 'winner' | 'moveLog'>;
const asMatch = (r: Played, reportedBy: string, createdAt = new Date().toISOString()): OnlineTournamentMatch => ({
  matchId: gameKey(r), tournamentId: 't', playerXId: r.playerXId, playerOId: r.playerOId, gameIndex: r.gameIndex,
  winner: r.winner, moveCount: r.moveLog.length, moveLog: r.moveLog, reportedBy, createdAt,
  seed: null, budgetVersion: null, movesHash: null, verificationStatus: 'unverified', verifiedBy: null, verifiedAt: null,
});
/** Every game of entry `x` in the default series, as recorded by `by`. */
const recordedGamesOf = (x: string, by: string): OnlineTournamentMatch[] =>
  buildSeriesSchedule(roster, 10)
    .filter((g) => g.playerXId === x)
    .map((g) => asMatch({ ...g, winner: 'draw', moveLog: [] }, by));
/** B's ten games: odd indices against A (entered first), even ones against C. */
const B_GAMES = ['b:a:1', 'b:a:3', 'b:a:5', 'b:a:7', 'b:a:9', 'b:c:0', 'b:c:2', 'b:c:4', 'b:c:6', 'b:c:8'];

let reported: OnlineTournamentMatch[];
let reporter: string;

beforeEach(() => {
  store().close();
  useOnlineTournamentStore.setState({ actionError: null });
  // Re-opening the same tournament keeps its metrics; start every test from a clean scope.
  useMetricsStore.getState().reset('local:test');
  tauri = true;
  reported = [];
  reporter = 'me';
  busArgs = null;
  for (const fn of [...Object.values(api), ...Object.values(bus), executeAstTurn, playPairing]) fn.mockReset();
  api.subscribeToTournament.mockReturnValue(() => undefined);
  api.get.mockResolvedValue(running);
  api.listParticipants.mockResolvedValue(roster);
  api.listMatches.mockImplementation(async () => [...reported]);
  api.getModel.mockImplementation(async (hash: string) => ({ irJson: `ir-${hash[0]}` }));
  api.reportMatch.mockImplementation(async (r: ReportTournamentMatchInput) => {
    reported.push(asMatch(r, reporter));
    return { matchId: 'm', duplicate: false, completed: false, championParticipantId: null };
  });
  for (const fn of Object.values(bus)) fn.mockResolvedValue(undefined);
  executeAstTurn.mockResolvedValue({ sb: 0, cell: 0, timedOut: false });
  playPairing.mockImplementation(async (movers: { x: (s: unknown) => Promise<unknown>; o: (s: unknown) => Promise<unknown> }) => {
    await movers.x({});
    await movers.o({});
    return { kind: 'finished', winner: 'X', moves: [{ sb: 4, cell: 4 }], forfeit: null, timedOut: false };
  });
});

const waitForRunner = () => vi.waitFor(() => expect(['done', 'error', 'idle']).toContain(store().runnerStatus));
const reportedKeys = () => api.reportMatch.mock.calls.map((c) => gameKey(c[0] as ReportTournamentMatchInput));

describe('online tournament runner', () => {
  it('plays exactly the series games this node owns as X, locally, and reports each one', async () => {
    await store().open('t', 'me');
    await waitForRunner();

    expect(store().runnerStatus).toBe('done');
    expect(reportedKeys()).toEqual(B_GAMES);
    expect(api.reportMatch.mock.calls[0][0]).toMatchObject({
      tournamentId: 't', gameIndex: 1, modelXHash: 'b'.repeat(64), modelOHash: 'a'.repeat(64), winner: 'X',
      seed: deriveGameSeed('t', { playerXId: 'b', playerOId: 'a', gameIndex: 1 }), budgetVersion: BUDGET_VERSION,
      movesHash: hashMoves([{ sb: 4, cell: 4 }], 'X'), timedOut: false,
    });
    // Both sides play with the seed of the game, so any device can repeat it.
    expect(executeAstTurn.mock.calls[0][3]).toBe(api.reportMatch.mock.calls[0][0].seed);
    // Both sides ran on the native engine with the registered IR of each entry.
    expect(executeAstTurn.mock.calls.slice(0, 2).map((c) => c[0])).toEqual(['ir-b', 'ir-a']);
    expect(executeAstTurn.mock.calls.slice(-2).map((c) => c[0])).toEqual(['ir-b', 'ir-c']);
    expect(bus.publishStarted).toHaveBeenCalledWith({ playerXId: 'b', playerOId: 'a', gameIndex: 1 });
    expect(bus.publishFinished).toHaveBeenCalledWith(expect.objectContaining({ playerXId: 'b', gameIndex: 1, winner: 'X', moveCount: 1 }));
    expect(store().matches).toHaveLength(10);
  });

  it('measures the time of every move around execute_ast_turn, per entry', async () => {
    await store().open('t', 'me');
    await waitForRunner();
    const { scope, engine } = useMetricsStore.getState();
    expect(scope).toBe('online:t');
    expect(engine.agents.b).toMatchObject({ moves: 10, games: 10 });
    expect(engine.agents.a).toMatchObject({ moves: 5, games: 5 });
    expect(engine.gamesFinished).toBe(10);
  });

  it('never runs another owner\'s games on its own, even an absent one', async () => {
    api.get.mockResolvedValue({ ...running, startedAt: new Date(Date.now() - 60 * MIN).toISOString() });
    reported = recordedGamesOf('a', 'host');
    await store().open('t', 'host');
    await waitForRunner();
    expect(store().runnerStatus).toBe('done');
    expect(api.reportMatch).not.toHaveBeenCalled();
  });

  it('does nothing while registering and waits for the start', async () => {
    api.get.mockResolvedValue({ ...running, status: 'registering', startedAt: null });
    await store().open('t', 'me');
    expect(store().runnerStatus).toBe('idle');
    expect(playPairing).not.toHaveBeenCalled();
  });

  it('carries on when another node already reported a game', async () => {
    api.reportMatch.mockImplementationOnce(async (r: ReportTournamentMatchInput) => {
      reported.push(asMatch(r, 'host'));
      throw { code: 'P0001', message: 'MATCH_ALREADY_REPORTED', details: null, hint: null };
    });
    await store().open('t', 'me');
    await waitForRunner();
    expect(store().runnerStatus).toBe('done');
    expect(api.reportMatch).toHaveBeenCalledTimes(10);
  });

  it('stops with a readable error on any other rejection', async () => {
    api.reportMatch.mockRejectedValue({ code: 'P0001', message: 'SIGNATURE_MISMATCH', details: null, hint: null });
    await store().open('t', 'me');
    await waitForRunner();
    expect(store()).toMatchObject({ runnerStatus: 'error', runnerError: 'A model does not match its signed tournament entry.' });
    expect(api.reportMatch).toHaveBeenCalledTimes(1);
  });

  it('retries after a transient failure instead of stalling', async () => {
    vi.useFakeTimers();
    try {
      api.reportMatch.mockRejectedValueOnce({ code: 'UNKNOWN', message: 'Failed to fetch', details: null, hint: null });
      await store().open('t', 'me');
      await vi.advanceTimersByTimeAsync(0);
      expect(store()).toMatchObject({ runnerStatus: 'error', runnerError: 'No connection. Check your network and try again.' });

      await vi.advanceTimersByTimeAsync(5_000);
      expect(store().runnerStatus).toBe('done');
      expect(reported.map((m) => m.matchId)).toEqual(B_GAMES);
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks the bus to drop events naming ids outside the roster, and routes metrics to the metrics store', async () => {
    api.get.mockResolvedValue({ ...running, status: 'registering', startedAt: null });
    await store().open('t', 'me');
    expect(busArgs?.isKnownEntry('c')).toBe(true);
    expect(busArgs?.isKnownEntry('forged')).toBe(false);

    busArgs?.onEvent({ type: 'match:started', payload: { tournamentId: 't', playerXId: 'c', playerOId: 'a', gameIndex: 1 } });
    expect(Object.keys(store().live)).toEqual(['c:a:1']);

    const sample = { cpuPercent: 10, memUsedBytes: 1, memTotalBytes: 2, avgMoveMs: 3, gamesPerMinute: 4, sampledAt: 5 };
    busArgs?.onEvent({ type: 'metrics:sample', payload: { tournamentId: 't', participantId: 'c', ...sample } });
    expect(useMetricsStore.getState().remote).toEqual({ c: [sample] });
    expect(Object.keys(store().live)).toEqual(['c:a:1']);
  });

  it('publishes this node\'s metrics tagged with its entry', async () => {
    api.get.mockResolvedValue({ ...running, status: 'registering', startedAt: null });
    await store().open('t', 'me');
    const point = { cpuPercent: 10, memUsedBytes: 1, memTotalBytes: 2, avgMoveMs: 3, gamesPerMinute: 4, sampledAt: 5 };
    store().publishMetrics(point);
    expect(bus.publishMetrics).toHaveBeenCalledWith({ participantId: 'b', ...point });
  });

  it('a returning owner plays only its unrecorded games not running on another node', async () => {
    api.get.mockResolvedValue({ ...running, status: 'registering', startedAt: null });
    await store().open('t', 'me');
    busArgs?.onEvent({ type: 'match:started', payload: { tournamentId: 't', playerXId: 'b', playerOId: 'a', gameIndex: 5 } });

    api.get.mockResolvedValue(running);
    reported = [asMatch({ playerXId: 'b', playerOId: 'a', gameIndex: 1, winner: 'O', moveLog: [] }, 'host')];
    await store().startTournament();
    await waitForRunner();

    expect(reportedKeys()).toEqual(B_GAMES.filter((k) => k !== 'b:a:1' && k !== 'b:a:5'));
  });

  it('refuses to run outside the desktop app (no cloud fallback)', async () => {
    tauri = false;
    await store().open('t', 'me');
    expect(store().runnerStatus).toBe('error');
    expect(playPairing).not.toHaveBeenCalled();
  });

  it('close() abandons the run without reporting', async () => {
    let release: () => void = () => undefined;
    playPairing.mockImplementationOnce(
      (_m: unknown, hooks: { cancelled: () => boolean }) =>
        new Promise((resolve) => {
          release = () => resolve(hooks.cancelled() ? { kind: 'cancelled' } : { kind: 'finished', winner: 'X', moves: [], forfeit: null, timedOut: false });
        }),
    );
    await store().open('t', 'me');
    await vi.waitFor(() => expect(playPairing).toHaveBeenCalled());
    store().close();
    release();
    await new Promise((r) => setTimeout(r, 0));
    expect(api.reportMatch).not.toHaveBeenCalled();
    expect(bus.close).toHaveBeenCalled();
    expect(store().tournament).toBeNull();
  });
});

describe('host takeover', () => {
  beforeEach(() => {
    api.get.mockResolvedValue({ ...running, startedAt: new Date(Date.now() - 10 * MIN).toISOString() });
    // The host's own games are done; u3 (entry c) never reported.
    reported = recordedGamesOf('a', 'host');
    reporter = 'host';
  });

  it('runs all pending games of an absent participant, including those against the host', async () => {
    await store().open('t', 'host');
    await waitForRunner();
    expect(api.reportMatch).not.toHaveBeenCalled();

    store().takeOver('u3');
    expect(store().adopted).toEqual(['u3']);
    await vi.waitFor(() => expect(api.reportMatch).toHaveBeenCalledTimes(10));
    await waitForRunner();

    const reports = api.reportMatch.mock.calls.map((c) => c[0] as ReportTournamentMatchInput);
    expect(reports.every((r) => r.playerXId === 'c')).toBe(true);
    expect(reports.some((r) => r.playerOId === 'a')).toBe(true);
    expect(reported.filter((m) => m.playerXId === 'c').every((m) => m.reportedBy === 'host')).toBe(true);
  });

  it('does nothing for a participant who is not absent yet', async () => {
    reported.push(asMatch({ playerXId: 'c', playerOId: 'a', gameIndex: 1, winner: 'X', moveLog: [] }, 'u3', new Date(Date.now() - MIN).toISOString()));
    await store().open('t', 'host');
    await waitForRunner();
    store().takeOver('u3');
    expect(store().adopted).toEqual([]);
    expect(api.reportMatch).not.toHaveBeenCalled();
  });

  it('only the host may take over', async () => {
    reported = [...reported, ...recordedGamesOf('b', 'me')];
    await store().open('t', 'me');
    await waitForRunner();
    store().takeOver('u3');
    expect(store().adopted).toEqual([]);
    expect(api.reportMatch).not.toHaveBeenCalled();
  });

  it('un-adopts the participant when the server rejects the takeover', async () => {
    api.reportMatch.mockRejectedValue({ code: 'P0001', message: 'NOT_AUTHORIZED_REPORTER', details: null, hint: null });
    await store().open('t', 'host');
    await waitForRunner();

    store().takeOver('u3');
    await vi.waitFor(() => expect(store().adopted).toEqual([]));
    await waitForRunner();
    expect(api.reportMatch).toHaveBeenCalledTimes(1);
    expect(store().actionError).toMatch(/not absent/);
    expect(store().runnerStatus).toBe('done');
  });
});

describe('verification of games reported by others', () => {
  const G = { playerXId: 'c', playerOId: 'b', gameIndex: 1 };
  /** A game u3 reported against this node's entry; the mocked engine always gives X with one move. */
  const fromU3 = (over: Partial<OnlineTournamentMatch> = {}): OnlineTournamentMatch => ({
    ...asMatch({ ...G, winner: 'X', moveLog: [{ sb: 4, cell: 4 }] }, 'u3'),
    seed: 42, budgetVersion: BUDGET_VERSION, movesHash: hashMoves([{ sb: 4, cell: 4 }], 'X'), ...over,
  });
  /** Stands in for the server: compares, and records the status. */
  const server = async (v: SubmitGameVerificationInput): Promise<GameVerificationStatus> => {
    const m = reported.find((r) => r.matchId === v.matchId) as OnlineTournamentMatch;
    const verificationStatus = hashMoves(v.moveLog, v.winner) === m.movesHash ? 'verified' : 'disputed';
    reported = reported.map((r) => (r === m ? { ...m, verificationStatus, verifiedBy: 'me', verifiedAt: new Date().toISOString() } : r));
    return verificationStatus;
  };
  const statusOfGame = () => store().matches.find((m) => m.matchId === gameKey(G))?.verificationStatus;

  beforeEach(() => {
    reported = recordedGamesOf('b', 'me');
    api.submitVerification.mockImplementation(server);
  });

  it('replays an honest game with its seed and gets it verified, without any action', async () => {
    reported.push(fromU3());
    await store().open('t', 'me');
    await waitForRunner();
    expect(executeAstTurn.mock.calls.map((c) => [c[0], c[3]])).toEqual([['ir-c', 42], ['ir-b', 42]]);
    expect(api.submitVerification).toHaveBeenCalledWith({
      matchId: gameKey(G), winner: 'X', moveLog: [{ sb: 4, cell: 4 }], budgetVersion: BUDGET_VERSION,
    });
    expect(statusOfGame()).toBe('verified');
    expect(api.reportMatch).not.toHaveBeenCalled();
  });

  it('a tampered report ends up disputed and out of the standings', async () => {
    // u3's modified client claims a win for O that the agents do not play.
    reported.push(fromU3({ winner: 'O', movesHash: hashMoves([{ sb: 4, cell: 4 }], 'O') }));
    await store().open('t', 'me');
    await waitForRunner();
    expect(playPairing).toHaveBeenCalledTimes(2);
    expect(statusOfGame()).toBe('disputed');
    const rows = computeOnlineStandings(roster, store().matches.filter((m) => m.playerXId === 'c'), running, Date.now() + 60 * MIN);
    expect(rows.every((r) => r.played === 0)).toBe(true);
    // One attempt: the node does not keep replaying it.
    expect(api.submitVerification).toHaveBeenCalledTimes(1);
  });

  it('never disputes when its own replays disagree or hit the time limit', async () => {
    const result = (over: object) => ({ kind: 'finished', winner: 'O', moves: [], forfeit: null, timedOut: false, ...over });
    playPairing.mockReset();
    playPairing.mockResolvedValueOnce(result({})).mockResolvedValueOnce(result({ winner: 'draw' }));
    reported.push(fromU3());
    await store().open('t', 'me');
    await waitForRunner();
    playPairing.mockResolvedValueOnce(result({ timedOut: true }));
    await store().open('t', 'me');
    await waitForRunner();
    expect(playPairing).toHaveBeenCalledTimes(3);
    expect(api.submitVerification).not.toHaveBeenCalled();
  });

  it('verifies a game that arrives while the tournament is open', async () => {
    await store().open('t', 'me');
    await waitForRunner();
    reported.push(fromU3());
    const [, handlers] = api.subscribeToTournament.mock.calls[0] as unknown as [string, { onMatch: (m: OnlineTournamentMatch) => void }];
    handlers.onMatch(fromU3());
    await vi.waitFor(() => expect(statusOfGame()).toBe('verified'));
  });

  it('the host verifies for an absent opponent when the timeout ends', async () => {
    vi.useFakeTimers();
    try {
      reported = [...recordedGamesOf('a', 'host'), fromU3({ createdAt: new Date().toISOString() })];
      await store().open('t', 'host');
      await vi.advanceTimersByTimeAsync(4 * MIN);
      expect(api.submitVerification).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(2 * MIN);
      expect(api.submitVerification).toHaveBeenCalledTimes(1);
      expect(statusOfGame()).toBe('verified');
    } finally {
      vi.useRealTimers();
    }
  });

  it('the host settles a dispute only when asked', async () => {
    reported = [...recordedGamesOf('a', 'host'), fromU3({ verificationStatus: 'disputed', verifiedBy: 'me', verifiedAt: new Date().toISOString() })];
    await store().open('t', 'host');
    await waitForRunner();
    expect(playPairing).not.toHaveBeenCalled();

    store().resolveDispute(gameKey(G));
    expect(store().resolving).toEqual([gameKey(G)]);
    await vi.waitFor(() => expect(statusOfGame()).toBe('verified'));
    expect(store()).toMatchObject({ resolving: [], actionError: null });
  });

  it('closes the tournament once every game is reported and the last timeout ends', async () => {
    vi.useFakeTimers();
    try {
      reported = ['a', 'b', 'c'].flatMap((x) => recordedGamesOf(x, x === 'b' ? 'me' : x === 'a' ? 'host' : 'u3'));
      api.settle.mockImplementation(async () => {
        api.get.mockResolvedValue({ ...running, status: 'completed' });
        return true;
      });
      await store().open('t', 'me');
      await vi.advanceTimersByTimeAsync(4 * MIN);
      expect(api.settle).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(2 * MIN);
      expect(api.settle).toHaveBeenCalledTimes(1);
      expect(store().tournament?.status).toBe('completed');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('account switch', () => {
  it('closes the open tournament and forgets the user when another account signs in', async () => {
    api.get.mockResolvedValue({ ...running, status: 'registering', startedAt: null });
    await store().open('t', 'me');
    expect(store()).toMatchObject({ myUserId: 'me', tournament: { id: 't' } });

    authListener({ userId: 'me' });
    expect(store().tournament).not.toBeNull();

    authListener({ userId: 'someone-else' });
    expect(store()).toMatchObject({ myUserId: null, tournament: null, participants: [] });
    expect(bus.close).toHaveBeenCalled();
  });

  it('closes on sign-out', async () => {
    api.get.mockResolvedValue({ ...running, status: 'registering', startedAt: null });
    await store().open('t', 'me');
    authListener(null);
    expect(store().tournament).toBeNull();
  });
});

describe('applyBusEvent', () => {
  const p: OnlineTournamentPairing = { playerXId: 'x', playerOId: 'o', gameIndex: 0 };
  const q: OnlineTournamentPairing = { playerXId: 'o', playerOId: 'x', gameIndex: 1 };

  it('builds the live board move by move and follows the first running game', () => {
    let s = applyBusEvent({}, null, { type: 'match:started', payload: { tournamentId: 't', ...p } }, 1);
    s = applyBusEvent(s.live, s.followedKey, { type: 'match:move', payload: { tournamentId: 't', ...p, moveNumber: 1, player: 'X', move: { sb: 4, cell: 4 } } }, 2);
    // A gap is ignored rather than corrupting the board.
    s = applyBusEvent(s.live, s.followedKey, { type: 'match:move', payload: { tournamentId: 't', ...p, moveNumber: 3, player: 'X', move: { sb: 0, cell: 0 } } }, 3);
    expect(s.followedKey).toBe('x:o:0');
    expect(s.live['x:o:0']).toMatchObject({ status: 'running', gameIndex: 0, moves: [{ sb: 4, cell: 4 }] });

    // Another game starting does not steal focus from a running one…
    s = applyBusEvent(s.live, s.followedKey, { type: 'match:started', payload: { tournamentId: 't', ...q } }, 4);
    expect(s.followedKey).toBe('x:o:0');
    // …but once the followed one is finished, the next start takes over.
    s = applyBusEvent(s.live, s.followedKey, { type: 'match:finished', payload: { tournamentId: 't', ...p, winner: 'O', moveCount: 2, moves: [{ sb: 4, cell: 4 }, { sb: 4, cell: 0 }], seed: 1, budgetVersion: 1, movesHash: 'h' } }, 5);
    expect(s.live['x:o:0']).toMatchObject({ status: 'finished', winner: 'O', moves: [{ sb: 4, cell: 4 }, { sb: 4, cell: 0 }] });
    s = applyBusEvent(s.live, s.followedKey, { type: 'match:started', payload: { tournamentId: 't', ...q } }, 6);
    expect(s.followedKey).toBe('o:x:1');
  });

  it('keeps the games of one series apart', () => {
    let s = applyBusEvent({}, null, { type: 'match:started', payload: { tournamentId: 't', ...p } }, 1);
    s = applyBusEvent(s.live, s.followedKey, { type: 'match:started', payload: { tournamentId: 't', ...p, gameIndex: 2 } }, 2);
    expect(Object.keys(s.live).sort()).toEqual(['x:o:0', 'x:o:2']);
  });
});
