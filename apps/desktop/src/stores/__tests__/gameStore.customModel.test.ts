import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '@/stores/gameStore';

const store = () => useGameStore.getState();

beforeEach(() => store().resetGame());

describe('gameStore test-play against a builder model', () => {
  it('starts a single-player game (mode ai, bot plays O) carrying the IR and no built-in agent id', () => {
    store().startCustomModelGame('Ana', 'My AI', '{"ir":true}', 9999);
    expect(store()).toMatchObject({
      mode: 'ai', botSide: 'O', isActive: true, playerX: 'Ana', playerO: 'My AI',
      aiAgentId: null, customModelIr: '{"ir":true}', initialTime: 9999, gameWinner: null,
    });
  });

  it('a fresh game each time reflects the newest IR (iteration without saving)', () => {
    store().startCustomModelGame('Ana', 'My AI', '{"v":1}', 9999);
    store().makeMove(0, 0);
    store().startCustomModelGame('Ana', 'My AI', '{"v":2}', 9999);
    expect(store().customModelIr).toBe('{"v":2}');
    expect(store().game.history).toHaveLength(0);
  });

  it.each([
    ['resetGame', () => store().resetGame()],
    ['startLocalGame', () => store().startLocalGame('A', 'B', 300)],
    ['startAiGame', () => store().startAiGame('A', 'builtin.random.easy', 300)],
    ['startOnlineGame', () => store().startOnlineGame('A', 'B', 300)],
    ['startAgentGame', () => store().startAgentGame('A', 'py', 300)],
  ])('%s clears a previous custom model so it can never leak into another game', (_name, act) => {
    store().startCustomModelGame('Ana', 'My AI', '{"ir":true}', 9999);
    act();
    expect(store().customModelIr).toBeNull();
  });
});
