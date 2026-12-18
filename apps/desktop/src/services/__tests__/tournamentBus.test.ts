import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TournamentBusEvent } from '@ultimate-tricki/types';

const send = vi.fn();
const close = vi.fn();
let deliver: (event: string, payload: unknown) => void = () => undefined;
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    onlineTournaments: {
      openBroadcast: (_id: string, onMessage: (event: string, payload: unknown) => void) => {
        deliver = onMessage;
        return { send, close };
      },
    },
  },
}));

const { openTournamentBus, parseBusEvent } = await import('@/services/tournamentBus.service');

const T = 't1';
const pairing = { playerXId: 'px', playerOId: 'po', gameIndex: 3 };
const metrics = {
  participantId: 'px', cpuPercent: 42.5, memUsedBytes: 4e9, memTotalBytes: 16e9, avgMoveMs: 12, gamesPerMinute: 3.5, sampledAt: 1_700_000_000_000,
};

beforeEach(() => {
  send.mockReset().mockResolvedValue(undefined);
  close.mockReset();
});
afterEach(() => vi.useRealTimers());

const evidence = { seed: 1, budgetVersion: 1, movesHash: 'h' };

describe('parseBusEvent', () => {
  it('parses the four event kinds', () => {
    expect(parseBusEvent(T, 'match:started', { tournamentId: T, ...pairing })).toEqual({
      type: 'match:started', payload: { tournamentId: T, ...pairing },
    });
    expect(parseBusEvent(T, 'match:move', { tournamentId: T, ...pairing, moveNumber: 1, player: 'X', move: { sb: 4, cell: 0 } }))
      .toMatchObject({ type: 'match:move', payload: { moveNumber: 1, move: { sb: 4, cell: 0 } } });
    expect(parseBusEvent(T, 'match:finished', { tournamentId: T, ...pairing, winner: 'draw', moveCount: 1, moves: [{ sb: 0, cell: 0 }], ...evidence }))
      .toMatchObject({ type: 'match:finished', payload: { winner: 'draw', moves: [{ sb: 0, cell: 0 }], gameIndex: 3 } });
    expect(parseBusEvent(T, 'metrics:sample', { tournamentId: T, ...metrics })).toEqual({
      type: 'metrics:sample', payload: { tournamentId: T, ...metrics },
    });
  });

  it('requires a valid game index on match events', () => {
    const { gameIndex: _gameIndex, ...noIndex } = pairing;
    expect(parseBusEvent(T, 'match:started', { tournamentId: T, ...noIndex })).toBeNull();
    expect(parseBusEvent(T, 'match:started', { tournamentId: T, ...pairing, gameIndex: -1 })).toBeNull();
    expect(parseBusEvent(T, 'match:started', { tournamentId: T, ...pairing, gameIndex: 1.5 })).toBeNull();
  });

  it('drops malformed metrics samples', () => {
    expect(parseBusEvent(T, 'metrics:sample', { tournamentId: T, ...metrics, cpuPercent: 140 })).toBeNull();
    expect(parseBusEvent(T, 'metrics:sample', { tournamentId: T, ...metrics, memUsedBytes: 'lots' })).toBeNull();
    expect(parseBusEvent(T, 'metrics:sample', { tournamentId: T, ...metrics, avgMoveMs: Number.NaN })).toBeNull();
    expect(parseBusEvent(T, 'metrics:sample', { tournamentId: T, ...metrics, participantId: 7 })).toBeNull();
    expect(parseBusEvent(T, 'metrics:sample', { tournamentId: 'other', ...metrics })).toBeNull();
  });

  it('drops malformed payloads and other tournaments', () => {
    expect(parseBusEvent(T, 'match:started', { tournamentId: 'other', ...pairing })).toBeNull();
    expect(parseBusEvent(T, 'match:move', { tournamentId: T, ...pairing, moveNumber: 1, player: 'Z', move: { sb: 0, cell: 0 } })).toBeNull();
    expect(parseBusEvent(T, 'match:finished', { tournamentId: T, ...pairing, winner: 'X', moveCount: 1, moves: 'no', ...evidence })).toBeNull();
    expect(parseBusEvent(T, 'match:unknown', { tournamentId: T, ...pairing })).toBeNull();
    expect(parseBusEvent(T, 'match:started', null)).toBeNull();
  });
});

describe('openTournamentBus', () => {
  it('delivers only valid events of this tournament', () => {
    const events: TournamentBusEvent[] = [];
    openTournamentBus(T, (e) => events.push(e));

    deliver('match:started', { tournamentId: T, ...pairing });
    deliver('match:started', { tournamentId: 'other', ...pairing });
    deliver('match:move', { garbage: true });

    expect(events).toEqual([{ type: 'match:started', payload: { tournamentId: T, ...pairing } }]);
  });

  it('drops events naming entries outside the roster', () => {
    const events: TournamentBusEvent[] = [];
    openTournamentBus(T, (e) => events.push(e), (id) => id === 'px' || id === 'po');

    deliver('match:started', { tournamentId: T, ...pairing, playerOId: 'stranger' });
    deliver('metrics:sample', { tournamentId: T, ...metrics, participantId: 'stranger' });
    deliver('metrics:sample', { tournamentId: T, ...metrics });

    expect(events).toEqual([{ type: 'metrics:sample', payload: { tournamentId: T, ...metrics } }]);
  });

  it('publishes metrics at most every 2 s, without waiting for queued moves', async () => {
    vi.useFakeTimers();
    const bus = openTournamentBus(T, () => undefined);
    void bus.publishMove({ ...pairing, moveNumber: 1, player: 'X', move: { sb: 4, cell: 4 } });
    void bus.publishMove({ ...pairing, moveNumber: 2, player: 'O', move: { sb: 4, cell: 0 } });

    await expect(bus.publishMetrics(metrics)).resolves.toBe(true);
    await expect(bus.publishMetrics(metrics)).resolves.toBe(false);
    expect(send.mock.calls.filter((c) => c[0] === 'metrics:sample')).toEqual([['metrics:sample', { tournamentId: T, ...metrics }]]);

    await vi.advanceTimersByTimeAsync(1_999);
    await expect(bus.publishMetrics(metrics)).resolves.toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(bus.publishMetrics(metrics)).resolves.toBe(true);
    expect(send.mock.calls.filter((c) => c[0] === 'metrics:sample')).toHaveLength(2);

    bus.close();
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(bus.publishMetrics(metrics)).resolves.toBe(false);
  });

  it('stamps the tournament id and keeps order: moves spaced, finished after queued moves', async () => {
    vi.useFakeTimers();
    const bus = openTournamentBus(T, () => undefined);

    void bus.publishStarted(pairing);
    const m1 = bus.publishMove({ ...pairing, moveNumber: 1, player: 'X', move: { sb: 4, cell: 4 } });
    const m2 = bus.publishMove({ ...pairing, moveNumber: 2, player: 'O', move: { sb: 4, cell: 0 } });
    const fin = bus.publishFinished({ ...pairing, winner: 'X', moveCount: 2, moves: [], ...evidence });

    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls.map((c) => c[0])).toEqual(['match:started', 'match:move']);
    await vi.advanceTimersByTimeAsync(16);
    await Promise.all([m1, m2, fin]);

    expect(send.mock.calls.map((c) => c[0])).toEqual(['match:started', 'match:move', 'match:move', 'match:finished']);
    expect(send.mock.calls[2][1]).toEqual({ tournamentId: T, ...pairing, moveNumber: 2, player: 'O', move: { sb: 4, cell: 0 } });
  });

  it('a failed send does not block later events, and close stops sending', async () => {
    send.mockRejectedValueOnce(new Error('offline'));
    const bus = openTournamentBus(T, () => undefined);

    await expect(bus.publishStarted(pairing)).rejects.toThrow('offline');
    await bus.publishFinished({ ...pairing, winner: 'O', moveCount: 0, moves: [], ...evidence });
    expect(send).toHaveBeenCalledTimes(2);

    bus.close();
    bus.close();
    await bus.publishStarted(pairing);
    expect(send).toHaveBeenCalledTimes(2);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
