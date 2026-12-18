import { describe, expect, it, vi } from 'vitest';
import type { GameState } from '@ultimate-tricki/types';
import type { AgentMove } from '@/types/agent';
import { gameEngineService } from '@/services/game-engine.service';
import { playPairing } from '@/utils/onlineMatchRunner';

/** Plays the first legal move: a deterministic stand-in for the native engine. */
const firstLegal = async (state: GameState): Promise<AgentMove> => {
  const [move] = gameEngineService.getLegalMoves(state);
  return { sb: move.sb, cell: move.cell };
};
const hooks = () => ({ onMove: vi.fn(), cancelled: () => false, pause: () => Promise.resolve() });

describe('playPairing', () => {
  it('plays a full game locally, X first, reporting every move', async () => {
    const h = hooks();
    const outcome = await playPairing({ x: firstLegal, o: firstLegal }, h);

    expect(outcome.kind).toBe('finished');
    if (outcome.kind !== 'finished') return;
    expect(['X', 'O', 'draw']).toContain(outcome.winner);
    expect(outcome.forfeit).toBeNull();
    expect(h.onMove).toHaveBeenCalledTimes(outcome.moves.length);
    expect(h.onMove.mock.calls[0][3]).toBe('X');
    expect(h.onMove.mock.calls[1][3]).toBe('O');
  });

  it('a side whose engine throws forfeits', async () => {
    const outcome = await playPairing({ x: firstLegal, o: () => Promise.reject(new Error('bad IR')) }, hooks());
    expect(outcome).toEqual({ kind: 'finished', winner: 'X', moves: [expect.any(Object)], forfeit: 'O', timedOut: false });
  });

  it('an illegal move forfeits and is not recorded', async () => {
    const illegal = async (): Promise<AgentMove> => ({ sb: 9, cell: 9 });
    const outcome = await playPairing({ x: illegal, o: firstLegal }, hooks());
    expect(outcome).toEqual({ kind: 'finished', winner: 'O', moves: [], forfeit: 'X', timedOut: false });
  });

  it('flags a game in which a move was cut by the time limit', async () => {
    let moves = 0;
    const slowOnce = async (state: GameState) => ({ ...(await firstLegal(state)), timedOut: ++moves === 2 });
    await expect(playPairing({ x: slowOnce, o: firstLegal }, hooks())).resolves.toMatchObject({ kind: 'finished', timedOut: true });
    await expect(playPairing({ x: firstLegal, o: firstLegal }, hooks())).resolves.toMatchObject({ timedOut: false });
  });

  it('stops without a result when cancelled', async () => {
    let calls = 0;
    const outcome = await playPairing({ x: firstLegal, o: firstLegal }, { ...hooks(), cancelled: () => ++calls > 3 });
    expect(outcome).toEqual({ kind: 'cancelled' });
  });
});
