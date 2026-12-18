import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIME_PRESETS, UNLIMITED } from '@ultimate-tricki/game-core';

vi.mock('@/services/supabase.service', () => ({ supabaseService: { auth: { signOut: async () => {} } }, isSupabaseConfigured: () => true }));

import { LOCAL_MATCH_KEY } from '@/services/local-match.service';
import { useGameStore } from '../gameStore';
import { useNetworkStore } from '../network.store';
import { useUserStore } from '../userStore';

const store = useGameStore.getState;
const stored = (): string | null => localStorage.getItem(LOCAL_MATCH_KEY);
const play = (moves: [number, number][]): void => moves.forEach(([sb, cell]) => store().makeMove(sb, cell));
/** A page load: fresh memory, same browser storage. */
function reload(): void {
  const raw = stored();
  store().resetGame();
  if (raw !== null) localStorage.setItem(LOCAL_MATCH_KEY, raw);
  store().restoreLocalGame();
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  useNetworkStore.getState().reset();
  store().startLocalGame('Ana', 'Luis', TIME_PRESETS.blitz);
});
afterEach(() => vi.useRealTimers());

describe('unfinished local match', () => {
  it('continues after a reload, without counting the time away', () => {
    store().resumePlayedTime();
    for (let i = 0; i < 10; i++) { vi.advanceTimersByTime(1000); store().tickTimer(); }
    play([[0, 1], [1, 1]]);
    const { game, timeX, timeO, startedAt } = store();

    vi.advanceTimersByTime(3_600_000);
    reload();

    expect(store()).toMatchObject({
      isActive: true, mode: 'local', playerX: 'Ana', playerO: 'Luis', localSide: 'X',
      game, timeX, timeO, startedAt, timeControl: TIME_PRESETS.blitz, playedMs: 10_000, clockAt: null,
    });
    expect([timeX, timeO]).toEqual([293, 303]);
  });

  it.each<[string, (raw: string) => string]>([
    ['not JSON', () => '{oops'],
    ['another version', (raw) => raw.replace('"version":1', '"version":2')],
    ['an illegal move', (raw) => raw.replace('"moves":[[0,1]]', '"moves":[[0,1],[5,5]]')],
    ['a cell off the board', (raw) => raw.replace('"moves":[[0,1]]', '"moves":[[0,12]]')],
    ['no clock', (raw) => raw.replace('"timeX":303,', '')],
    ['an unknown time control', (raw) => raw.replace('"baseSeconds":300', '"baseSeconds":"soon"')],
  ])('is discarded when it has %s', (_name, corrupt) => {
    play([[0, 1]]);
    const raw = stored() ?? '';
    const corrupted = corrupt(raw);
    expect(corrupted).not.toBe(raw);
    store().resetGame();
    localStorage.setItem(LOCAL_MATCH_KEY, corrupted);

    store().restoreLocalGame();

    expect(store().isActive).toBe(false);
    expect(stored()).toBeNull();
  });

  it.each<[string, () => void]>([
    ['resign', () => store().resignLocalGame()],
    ['timeout', () => { useGameStore.setState({ timeX: 1 }); store().tickTimer(); }],
    ['a win', () => {
      // X takes boards 0, 1 and 2, with O answering in the others.
      for (let i = 0; i < 81 && store().gameWinner === null; i++) {
        const { game } = store();
        const sb = game.activeSb ?? game.sb.findIndex((b) => b.winner === null);
        play([[sb, game.sb[sb].cells.findIndex((c) => c === null)]]);
      }
      expect(store().gameWinner).not.toBeNull();
    }],
    ['reset', () => store().resetGame()],
  ])('is deleted on %s', (_name, finish) => {
    expect(stored()).not.toBeNull();
    finish();
    expect(stored()).toBeNull();
  });

  it('is deleted on sign-out', async () => {
    await useUserStore.getState().signOut();
    expect(stored()).toBeNull();
    expect(store().isActive).toBe(false);
  });

  it('is never written by an online match', () => {
    store().resetGame();
    store().startOnlineGame('Ana', 'Luis', TIME_PRESETS.blitz);
    play([[0, 1]]);
    expect(stored()).toBeNull();
  });
});

describe('played time', () => {
  it.each([TIME_PRESETS.rapid, UNLIMITED])('counts only while the match is shown (%o)', (timeControl) => {
    store().startLocalGame('Ana', 'Luis', timeControl);
    store().resumePlayedTime();
    const tick = setInterval(() => store().tickTimer(), 1000);
    vi.advanceTimersByTime(60_000);
    store().pausePlayedTime();
    clearInterval(tick);
    vi.advanceTimersByTime(500_000);
    store().resumePlayedTime();
    vi.advanceTimersByTime(30_000);
    store().resignLocalGame();
    expect(store().playedMs).toBe(90_000);
  });

  it('ignores hours of device sleep', () => {
    store().resumePlayedTime();
    vi.advanceTimersByTime(8 * 3_600_000);
    store().tickTimer();
    expect(store().playedMs).toBe(60_000);
  });
});

it('rematch swaps the sides and keeps the time control', () => {
  store().startLocalGame('Ana', 'Luis', TIME_PRESETS.rapid);
  play([[0, 1]]);
  store().resignLocalGame();
  expect(store()).toMatchObject({ gameWinner: 'X', terminationReason: 'resignation' });
  store().rematchLocalGame();
  expect(store()).toMatchObject({
    playerX: 'Luis', playerO: 'Ana', localSide: 'O', timeControl: TIME_PRESETS.rapid, timeX: 600, timeO: 600, gameWinner: null, isActive: true,
  });
  expect(store().game.history).toHaveLength(0);
});
