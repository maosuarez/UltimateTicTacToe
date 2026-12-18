import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TournamentMoveEvent, TournamentProgressEvent } from '@ultimate-tricki/types';

type Handler = (event: { payload: unknown }) => void;
const listeners = new Map<string, Handler>();
const unlistened: string[] = [];
const listen = vi.fn(async (name: string, handler: Handler) => {
  listeners.set(name, handler);
  return async () => { unlistened.push(name); };
});
vi.mock('@tauri-apps/api/event', () => ({ listen: (name: string, h: Handler) => listen(name, h) }));

let native = true;
vi.mock('@/services/transport/localTransport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/transport/localTransport')>();
  return { ...actual, isTauri: () => native };
});

import { setLocalTransport } from '@/services/transport/localTransport';
import { tournamentService } from '@/services/native/tournament.service';
import { tournamentFrameBuffer } from '@/services/tournamentFrameBuffer';

const move: TournamentMoveEvent = {
  tournamentId: 't', matchId: 'm1', gameIndex: 0, moveNumber: 3, player: 'X', move: { sb: 1, cell: 2 }, elapsedMs: 4,
  board: { sb: [], turn: 'O', activeSb: 2, lastMove: null, history: [] },
};

beforeEach(() => {
  native = true;
  listeners.clear();
  unlistened.length = 0;
  listen.mockClear();
  tournamentFrameBuffer.clear();
});
afterEach(() => setLocalTransport(null));

describe('tournamentService.subscribe', () => {
  it('routes progress events to the callback and move events straight into the frame buffer', async () => {
    const onProgress = vi.fn();
    await tournamentService.subscribe(onProgress);

    const ev = { matchId: 'm1', status: 'started' } as TournamentProgressEvent;
    listeners.get('tournament-progress')?.({ payload: ev });
    listeners.get('tournament-move')?.({ payload: move });

    expect(onProgress).toHaveBeenCalledExactlyOnceWith(ev);
    expect(tournamentFrameBuffer.latest('m1')).toBe(move);
  });

  it('detaches both listeners exactly once, however often the result is called, and empties the buffer', async () => {
    const detach = await tournamentService.subscribe(vi.fn());
    tournamentFrameBuffer.push(move);

    detach();
    detach();
    await Promise.resolve();

    expect(unlistened.sort()).toEqual(['tournament-move', 'tournament-progress']);
    expect(tournamentFrameBuffer.latest('m1')).toBeNull();
  });

  it('removes the first listener when attaching the second fails', async () => {
    listen.mockImplementationOnce(async (name: string, handler: Handler) => {
      listeners.set(name, handler);
      return async () => { unlistened.push(name); };
    });
    listen.mockImplementationOnce(async () => { throw new Error('ipc down'); });

    await expect(tournamentService.subscribe(vi.fn())).rejects.toThrow('ipc down');
    await Promise.resolve();
    expect(unlistened).toEqual(['tournament-progress']);
  });

  it('rejects with a desktop-only message outside Tauri, attaching nothing', async () => {
    native = false;
    await expect(tournamentService.subscribe(vi.fn())).rejects.toThrow(/desktop application/);
    expect(listen).not.toHaveBeenCalled();
  });

  it('starts each subscription with an empty frame buffer', async () => {
    tournamentFrameBuffer.push(move);
    await tournamentService.subscribe(vi.fn());
    expect(tournamentFrameBuffer.latest('m1')).toBeNull();
  });
});

describe('tournamentService commands', () => {
  it('run invokes run_local_tournament with the models and the default series length', async () => {
    const invoke = vi.fn().mockResolvedValue({ tournamentId: 't' });
    setLocalTransport({ isNative: true, invoke });
    await expect(tournamentService.run([{ id: 'a', irJson: '{}' }])).resolves.toEqual({ tournamentId: 't' });
    expect(invoke).toHaveBeenCalledWith('run_local_tournament', { models: [{ id: 'a', irJson: '{}' }], gamesPerPairing: 10 });
  });

  it('run passes a custom series length', async () => {
    const invoke = vi.fn().mockResolvedValue({ tournamentId: 't' });
    setLocalTransport({ isNative: true, invoke });
    await tournamentService.run([{ id: 'a', irJson: '{}' }], 24);
    expect(invoke).toHaveBeenCalledWith('run_local_tournament', { models: [{ id: 'a', irJson: '{}' }], gamesPerPairing: 24 });
  });

  it('run rejects when there is no native runtime, and propagates a Rust rejection untouched', async () => {
    setLocalTransport({ isNative: false, invoke: vi.fn().mockResolvedValue(undefined) });
    await expect(tournamentService.run([])).rejects.toThrow(/desktop application/);
    setLocalTransport({ isNative: true, invoke: vi.fn().mockRejectedValue('duplicate model id: a') });
    await expect(tournamentService.run([])).rejects.toBe('duplicate model id: a');
  });

  it('cancel invokes cancel_local_tournament with the id and propagates the typed error', async () => {
    const invoke = vi.fn().mockResolvedValue(null);
    setLocalTransport({ isNative: true, invoke });
    await tournamentService.cancel('t1');
    expect(invoke).toHaveBeenCalledWith('cancel_local_tournament', { tournamentId: 't1' });
    invoke.mockRejectedValue({ kind: 'notRunning' });
    await expect(tournamentService.cancel('t1')).rejects.toEqual({ kind: 'notRunning' });
  });

  it('getMatchReplay invokes get_match_replay with the match id', async () => {
    const invoke = vi.fn().mockResolvedValue({ id: 'm1', moves: [] });
    setLocalTransport({ isNative: true, invoke });
    await tournamentService.getMatchReplay('m1');
    expect(invoke).toHaveBeenCalledWith('get_match_replay', { matchId: 'm1' });
  });
});
