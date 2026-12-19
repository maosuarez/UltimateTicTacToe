// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { GameState } from '@ultimate-tricki/types';
import i18n from '@/services/i18n';
import { initGame } from '@ultimate-tricki/game-core';
import { gameEngineService } from '@/services/game-engine.service';
// @vitest-environment jsdom
import { describeMatch } from '../MatchAnnouncer';

const names = { X: 'Ana', O: 'Luis' };
const t = i18n.getFixedT('en');
const play = (moves: [number, number][]): GameState => moves.reduce((g, [sb, cell]) => gameEngineService.applyMove(g, sb, cell).nextState, initGame());

describe('describeMatch', () => {
  it('starts with the free choice of board', () => {
    expect(describeMatch(t, initGame(), names, null)).toBe('Ana can play in any open board.');
  });

  it('announces the move and the required board', () => {
    expect(describeMatch(t, play([[0, 4]]), names, null)).toBe('Ana played board 1, cell 5. Luis must play in board 5.');
  });

  it('announces a captured board', () => {
    const game = play([[0, 1], [1, 0], [0, 4], [4, 0], [0, 7]]);
    expect(describeMatch(t, game, names, null)).toBe('Ana played board 1, cell 8. Ana won board 1. Luis must play in board 8.');
  });

  it('announces the result instead of the next turn', () => {
    expect(describeMatch(t, play([[0, 4]]), names, 'O')).toBe('Ana played board 1, cell 5. Luis wins the match.');
    expect(describeMatch(t, play([[0, 4]]), names, 'draw')).toContain('The match is a draw.');
  });
});
