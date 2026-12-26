import { beforeEach, describe, expect, it } from 'vitest';
import { UNLIMITED, timed } from '@ultimate-tricki/game-core';
import { useGameStore } from '@/stores/gameStore';

const store = () => useGameStore.getState();

beforeEach(() => store().resetGame());

describe('gameStore test-play against a builder model', () => {
  it('starts a single-player game (mode ai, bot plays O) carrying the IR and no built-in agent id', () => {
    store().startCustomModelGame('Ana', 'My AI', '{"ir":true}', UNLIMITED, 'X');
    expect(store()).toMatchObject({
      mode: 'ai', botSide: 'O', isActive: true, playerX: 'Ana', playerO: 'My AI',
      aiAgentId: null, customModelIr: '{"ir":true}', timeControl: UNLIMITED, gameWinner: null,
    });
  });

  it('a fresh game each time reflects the newest IR (iteration without saving)', () => {
    store().startCustomModelGame('Ana', 'My AI', '{"v":1}', UNLIMITED);
    store().makeMove(0, 0);
    store().startCustomModelGame('Ana', 'My AI', '{"v":2}', UNLIMITED);
    expect(store().customModelIr).toBe('{"v":2}');
    expect(store().game.history).toHaveLength(0);
  });

  it.each([
    ['resetGame', () => store().resetGame()],
    ['startLocalGame', () => store().startLocalGame('A', 'B', timed(300))],
    ['startAiGame', () => store().startAiGame('A', 'builtin.random.easy', timed(300))],
    ['startOnlineGame', () => store().startOnlineGame('A', 'B', timed(300))],
    ['startAgentGame', () => store().startAgentGame('A', 'py', timed(300))],
  ])('%s clears a previous custom model so it can never leak into another game', (_name, act) => {
    store().startCustomModelGame('Ana', 'My AI', '{"ir":true}', UNLIMITED);
    act();
    expect(store().customModelIr).toBeNull();
  });
});
