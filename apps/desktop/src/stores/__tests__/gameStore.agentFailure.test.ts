import { beforeEach, describe, expect, it } from 'vitest';
import type { AgentFailure } from '@/types/agent.types';
import { timed } from '@ultimate-tricki/game-core';
import { useGameStore } from '@/stores/gameStore';

const store = () => useGameStore.getState();
const failure: AgentFailure = { kind: 'timeout', message: 'agent did not respond within 5 s', stderrTail: null };

beforeEach(() => store().resetGame());

describe('gameStore.makeMove result', () => {
  it('reports applied, illegal and post-game moves', () => {
    store().startAgentGame('Ana', 'py', timed(300), 'X');
    expect(store().makeMove(4, 4)).toEqual({ ok: true });
    expect(store().makeMove(4, 4)).toEqual({ ok: false, reason: 'invalid_move' });
    store().forfeitByAgent(failure);
    expect(store().makeMove(4, 0)).toEqual({ ok: false, reason: 'game_over' });
  });
});

describe('gameStore.forfeitByAgent', () => {
  it('gives the game to the human side and keeps the failure', () => {
    store().startAgentGame('Ana', 'py', timed(300), 'X');
    store().forfeitByAgent(failure);
    expect(store()).toMatchObject({ gameWinner: 'X', terminationReason: 'agent_failure', agentFailure: failure });
  });

  it('does nothing without an agent or after the game ended', () => {
    store().startLocalGame('Ana', 'Luis', timed(300));
    store().forfeitByAgent(failure);
    expect(store().gameWinner).toBeNull();

    store().startAgentGame('Ana', 'py', timed(300), 'X');
    store().applyServerTermination('O', 'timeout');
    store().forfeitByAgent(failure);
    expect(store()).toMatchObject({ gameWinner: 'O', terminationReason: 'timeout', agentFailure: null });
  });

  it('is cleared by the next game', () => {
    store().startAgentGame('Ana', 'py', timed(300), 'X');
    store().forfeitByAgent(failure);
    store().startAgentGame('Ana', 'py', timed(300), 'X');
    expect(store()).toMatchObject({ gameWinner: null, terminationReason: null, agentFailure: null });
  });
});
