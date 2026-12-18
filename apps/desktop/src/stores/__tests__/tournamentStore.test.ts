import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TournamentProgressEvent, TournamentSummary } from '@ultimate-tricki/types';

const subscribe = vi.fn();
const run = vi.fn();
const cancel = vi.fn();
vi.mock('@/services/native/tournament.service', () => ({
  tournamentService: {
    subscribe: (...args: unknown[]) => subscribe(...args),
    run: (...args: unknown[]) => run(...args),
    cancel: (...args: unknown[]) => cancel(...args),
  },
}));

import { tournamentFrameBuffer } from '@/services/tournamentFrameBuffer';
import { useMetricsStore } from '@/stores/metricsStore';
import { useTournamentStore } from '@/stores/tournamentStore';

const store = () => useTournamentStore.getState();
const models = [
  { id: 'a', name: 'Alpha', irJson: '{"a":1}' },
  { id: 'b', name: 'Beta', irJson: '{"b":1}' },
];

const summary: TournamentSummary = {
  tournamentId: 't1',
  outcome: 'completed',
  gamesPerPairing: 10,
  totalMatches: 2,
  standings: [],
  matches: [
    { matchId: 'm1', modelXId: 'a', modelOId: 'b', gameIndex: 0, result: 'x_wins' },
    { matchId: 'm2', modelXId: 'b', modelOId: 'a', gameIndex: 1, result: 'draw' },
  ],
};

const progress = (
  matchId: string,
  status: 'started' | 'ended',
  result: TournamentProgressEvent['result'] = null,
  completed = 0,
  gameIndex = 0,
): TournamentProgressEvent => ({
  tournamentId: 't1', matchId, status, modelXId: 'a', modelOId: 'b', gameIndex, result, completed, total: 2,
  moveTimingsMs: status === 'ended' ? { x: [8, 2], o: [4] } : null,
  timedOutMoves: status === 'ended' ? { x: 1, o: 0 } : null,
});

/** subscribe() resolves with a spy `detach`; the captured handler feeds progress events in. */
function wireService() {
  const detach = vi.fn();
  let handler: (ev: TournamentProgressEvent) => void = () => undefined;
  subscribe.mockImplementation(async (h: typeof handler) => {
    handler = h;
    return detach;
  });
  return { detach, emit: (ev: TournamentProgressEvent) => handler(ev) };
}

beforeEach(() => {
  subscribe.mockReset();
  run.mockReset();
  cancel.mockReset();
  tournamentFrameBuffer.clear();
  useTournamentStore.setState({ status: 'idle' });
  store().reset();
});

describe('tournamentStore.start', () => {
  it('subscribes before running, passes ids and irJson verbatim, and detaches once it settles', async () => {
    const { detach } = wireService();
    const order: string[] = [];
    subscribe.mockImplementationOnce(async () => { order.push('subscribe'); return detach; });
    run.mockImplementation(async () => { order.push('run'); return summary; });

    await store().start(models);

    expect(order).toEqual(['subscribe', 'run']);
    expect(run).toHaveBeenCalledWith([{ id: 'a', irJson: '{"a":1}' }, { id: 'b', irJson: '{"b":1}' }], 10);
    expect(detach).toHaveBeenCalledTimes(1);
    expect(store()).toMatchObject({ status: 'finished', summary, completed: 2, total: 2, followedMatchId: null, error: null });
  });

  it('passes the chosen series length and keeps the game index of every match', async () => {
    const { emit } = wireService();
    let finish: (s: TournamentSummary) => void = () => undefined;
    run.mockReturnValue(new Promise<TournamentSummary>((resolve) => { finish = resolve; }));
    const done = store().start(models, 12);
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalled());

    expect(run).toHaveBeenCalledWith(expect.any(Array), 12);
    expect(store().gamesPerPairing).toBe(12);
    emit(progress('m7', 'started', null, 0, 7));
    expect(store().matches).toEqual([expect.objectContaining({ matchId: 'm7', gameIndex: 7, status: 'running' })]);

    finish(summary);
    await done;
    expect(store().matches.map((m) => m.gameIndex)).toEqual([0, 1]);
  });

  it('feeds the timings of every move (even if never shown) and game durations to the engine metrics of a fresh scope', async () => {
    const { emit } = wireService();
    let finish: (s: TournamentSummary) => void = () => undefined;
    run.mockReturnValue(new Promise<TournamentSummary>((resolve) => { finish = resolve; }));
    const done = store().start(models);
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalled());
    const scope = useMetricsStore.getState().scope;
    expect(scope).toMatch(/^local:/);

    emit(progress('m1', 'started'));
    emit(progress('m1', 'ended', 'x_wins', 1));

    finish(summary);
    await done;
    const { engine } = useMetricsStore.getState();
    expect(engine.agents.a).toMatchObject({ moves: 2, totalMoveMs: 10, maxMoveMs: 8, timedOutMoves: 1, games: 1 });
    expect(engine.agents.b).toMatchObject({ moves: 1, totalMoveMs: 4, timedOutMoves: 0, games: 1 });

    // The next run starts a new scope with empty metrics.
    wireService();
    run.mockResolvedValue(summary);
    await store().start(models);
    expect(useMetricsStore.getState().scope).not.toBe(scope);
    expect(useMetricsStore.getState().engine.gamesFinished).toBe(0);
  });

  it('is running immediately, with zeroed standings for every model', async () => {
    wireService();
    run.mockReturnValue(new Promise(() => undefined));
    void store().start(models);
    expect(store().status).toBe('running');
    expect(store().standings.map((r) => [r.name, r.wins])).toEqual([['Alpha', 0], ['Beta', 0]]);
  });

  it('ignores a second start while running (one subscription, one run)', async () => {
    wireService();
    let finish: (s: TournamentSummary) => void = () => undefined;
    run.mockReturnValue(new Promise<TournamentSummary>((resolve) => { finish = resolve; }));

    const first = store().start(models);
    await store().start(models);
    expect(subscribe).toHaveBeenCalledTimes(1);

    finish(summary);
    await first;
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('updates progress, matches, standings and the followed match from events while running', async () => {
    const { emit } = wireService();
    let finish: (s: TournamentSummary) => void = () => undefined;
    run.mockReturnValue(new Promise<TournamentSummary>((resolve) => { finish = resolve; }));
    const done = store().start(models);
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalled());

    emit(progress('m1', 'started'));
    expect(store()).toMatchObject({ followedMatchId: 'm1', total: 2, completed: 0 });

    tournamentFrameBuffer.push({
      tournamentId: 't1', matchId: 'm1', gameIndex: 0, moveNumber: 1, player: 'X', move: { sb: 0, cell: 0 },
      board: { sb: [], turn: 'O', activeSb: 0, lastMove: null, history: [] },
    });
    emit(progress('m1', 'ended', 'x_wins', 1));
    expect(store()).toMatchObject({ completed: 1, followedMatchId: null });
    expect(store().standings[0]).toMatchObject({ name: 'Alpha', wins: 1 });
    expect(tournamentFrameBuffer.latest('m1')).toBeNull();

    finish(summary);
    await done;
    expect(store().status).toBe('finished');
  });

  it('lets the user pin another running match, but not an ended or unknown one', async () => {
    const { emit } = wireService();
    let finish: (s: TournamentSummary) => void = () => undefined;
    run.mockReturnValue(new Promise<TournamentSummary>((resolve) => { finish = resolve; }));
    const done = store().start(models);
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalled());

    emit(progress('m1', 'started'));
    emit(progress('m2', 'started'));
    store().followMatch('m2');
    expect(store().followedMatchId).toBe('m2');
    store().followMatch('nope');
    expect(store().followedMatchId).toBe('m2');
    emit(progress('m1', 'ended', 'draw', 1));
    store().followMatch('m1');
    expect(store().followedMatchId).toBe('m2');

    finish(summary);
    await done;
  });

  it('records a friendly error and still detaches when the command rejects', async () => {
    const { detach } = wireService();
    run.mockRejectedValue('model abc is invalid: root must output a selector');

    await store().start(models);

    expect(store().status).toBe('error');
    expect(store().error).toMatch(/AI Builder/);
    expect(detach).toHaveBeenCalledTimes(1);
  });

  it('records an error and never runs when subscribing fails', async () => {
    subscribe.mockRejectedValue(new Error('Local tournaments require the desktop application.'));

    await store().start(models);

    expect(store().status).toBe('error');
    expect(store().error).toMatch(/desktop application/);
    expect(run).not.toHaveBeenCalled();
  });

  it('can start again after an error or a finished run, with a clean slate and its own subscription', async () => {
    const first = wireService();
    run.mockRejectedValueOnce('database is unavailable');
    await store().start(models);
    expect(store().status).toBe('error');

    const second = wireService();
    run.mockResolvedValueOnce(summary);
    await store().start(models);

    expect(store()).toMatchObject({ status: 'finished', error: null });
    expect(first.detach).toHaveBeenCalledTimes(1);
    expect(second.detach).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledTimes(2);
  });
});

describe('tournamentStore.cancel', () => {
  it('cancels the running tournament once and ends with the completed matches', async () => {
    const { emit } = wireService();
    let finish: (s: TournamentSummary) => void = () => undefined;
    run.mockReturnValue(new Promise<TournamentSummary>((resolve) => { finish = resolve; }));
    const done = store().start(models);
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalled());
    emit(progress('m1', 'started'));
    emit(progress('m1', 'ended', 'x_wins', 1));
    emit(progress('m2', 'started', null, 1));

    cancel.mockResolvedValue(undefined);
    await store().cancel();
    await store().cancel();
    expect(cancel).toHaveBeenCalledExactlyOnceWith('t1');
    expect(store()).toMatchObject({ status: 'running', cancelling: true });

    const partial: TournamentSummary = { ...summary, outcome: 'cancelled', matches: [summary.matches[0]] };
    finish(partial);
    await done;
    expect(store()).toMatchObject({ status: 'finished', cancelling: false, summary: partial, completed: 1, total: 2 });
    expect(store().matches.map((m) => m.matchId)).toEqual(['m1']);
  });

  it('can be repeated when the request is rejected', async () => {
    const { emit } = wireService();
    run.mockReturnValue(new Promise(() => undefined));
    void store().start(models);
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalled());
    emit(progress('m1', 'started'));

    cancel.mockRejectedValue({ kind: 'notRunning' });
    await store().cancel();
    expect(store().cancelling).toBe(false);
  });

  it('does nothing when no tournament is running', async () => {
    await store().cancel();
    expect(cancel).not.toHaveBeenCalled();
  });
});

describe('tournamentStore.reset', () => {
  it('returns to idle after a finished run', async () => {
    wireService();
    run.mockResolvedValue(summary);
    await store().start(models);
    store().reset();
    expect(store()).toMatchObject({ status: 'idle', matches: [], summary: null, participants: [] });
  });

  it('does nothing while a tournament is running', async () => {
    wireService();
    run.mockReturnValue(new Promise(() => undefined));
    void store().start(models);
    store().reset();
    expect(store().status).toBe('running');
  });
});
