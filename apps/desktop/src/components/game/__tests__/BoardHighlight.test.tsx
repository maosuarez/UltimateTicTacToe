// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { initGame } from '@ultimate-tricki/game-core';
import { MetaBoard } from '../MetaBoard';
import { UltimateBoard } from '../UltimateBoard';
import type { GameState } from '@ultimate-tricki/types';

afterEach(cleanup);

function gameWithActive(activeSb: number): GameState {
  return { ...initGame(), activeSb };
}

const blueBorders = (c: HTMLElement): number => c.querySelectorAll('div[style*="var(--blue)"]').length;

describe('active board highlight', () => {
  it('MetaBoard highlights the board to play in while the game runs, and not once it is over', () => {
    const game = gameWithActive(4);
    const live = render(<MetaBoard game={game} blueColor="#00f" redColor="#f00" />);
    expect(blueBorders(live.container)).toBe(1);
    cleanup();
    const over = render(<MetaBoard game={game} blueColor="#00f" redColor="#f00" finished />);
    expect(blueBorders(over.container)).toBe(0);
  });

  it('UltimateBoard drops the active highlight after the last move of a finished game', () => {
    const props = { game: gameWithActive(4), blueColor: '#00f', redColor: '#f00', canInteract: false, onMove: () => {}, showCoordinates: false, highlightLastMove: true };
    const live = render(<UltimateBoard {...props} />);
    const before = blueBorders(live.container);
    cleanup();
    const over = render(<UltimateBoard {...props} finished />);
    expect(before).toBeGreaterThan(0);
    expect(blueBorders(over.container)).toBe(0);
  });

  it('MetaBoard colours captured boards with the chosen colours instead of fixed red and blue', () => {
    const game = initGame();
    game.sb[0] = { ...game.sb[0], winner: 'O' };
    const { container } = render(<MetaBoard game={game} blueColor="#00f" redColor="#a855f7" />);
    expect(container.innerHTML).toContain('rgb(168, 85, 247)');
    expect(container.innerHTML).not.toContain('rgb(239, 68, 68)');
  });
});
