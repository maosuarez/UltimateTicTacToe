import { describe, expect, it } from 'vitest';
import { UNLIMITED } from '@ultimate-tricki/game-core';
import { finishedGameReplayRequest } from '../replayRequest';

describe('finishedGameReplayRequest', () => {
  it('carries the real duration of the game, also an unlimited one', () => {
    const now = new Date('2026-12-19T10:10:00Z');
    const request = finishedGameReplayRequest({
      history: [], playerX: 'A', playerO: 'B', mode: 'local', gameWinner: 'X', terminationReason: 'grid_victory',
      timeControl: UNLIMITED, startedAtMs: now.getTime() - 180_000, endedAtMs: now.getTime() - 60_000,
    }, 'game', now);
    expect(request.match.durationSeconds).toBe(120);
  });
});
