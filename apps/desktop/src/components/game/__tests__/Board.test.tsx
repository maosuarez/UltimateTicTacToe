// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { initGame } from '@ultimate-tricki/game-core';
import type { GameState } from '@ultimate-tricki/types';
import { gameEngineService } from '@/services/game-engine.service';
import { moveOnBoard } from '@/hooks/useBoardKeyboard';
import { UltimateBoard } from '../UltimateBoard';

afterEach(cleanup);

const COLORS = { blueColor: '#00f', redColor: '#f00', showCoordinates: false, highlightLastMove: true };
const cell = (name: string): HTMLElement => screen.getByRole('button', { name });
const after = (...moves: [number, number][]): GameState => moves.reduce((g, [sb, c]) => gameEngineService.applyMove(g, sb, c).nextState, initGame());
const press = (key: string): boolean => fireEvent.keyDown(document.activeElement!, { key });

describe('UltimateBoard keyboard use', () => {
  it('names cells by board, position and content, and sub-boards by state', () => {
    render(<UltimateBoard game={after([0, 4])} canInteract onMove={vi.fn()} {...COLORS} />);
    expect(cell('Board 1, cell 5, X')).toHaveAttribute('aria-disabled', 'true');
    expect(cell('Board 5, cell 1, empty')).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByRole('group', { name: 'Board 5, playable' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Board 2' })).toBeInTheDocument();
  });

  it('has one tab stop, on a playable cell', () => {
    render(<UltimateBoard game={after([0, 4])} canInteract onMove={vi.fn()} {...COLORS} />);
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toEqual([cell('Board 5, cell 1, empty')]);
  });

  it('moves with the arrow keys across sub-boards and stops at the edges', () => {
    render(<UltimateBoard game={initGame()} canInteract onMove={vi.fn()} {...COLORS} />);
    cell('Board 1, cell 3, empty').focus();
    press('ArrowRight');
    expect(cell('Board 2, cell 1, empty')).toHaveFocus();
    expect(cell('Board 2, cell 1, empty').tabIndex).toBe(0);
    press('ArrowUp');
    expect(cell('Board 2, cell 1, empty')).toHaveFocus();
    press('ArrowDown');
    expect(cell('Board 2, cell 4, empty')).toHaveFocus();
  });

  it('plays only playable cells, and only on the turn of the player', () => {
    const onMove = vi.fn();
    const { rerender } = render(<UltimateBoard game={after([0, 4])} canInteract onMove={onMove} {...COLORS} />);
    fireEvent.click(cell('Board 1, cell 1, empty'));
    fireEvent.click(cell('Board 5, cell 5, empty'));
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith(4, 4);
    rerender(<UltimateBoard game={after([0, 4])} canInteract={false} onMove={onMove} {...COLORS} />);
    expect(cell('Board 5, cell 1, empty')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(cell('Board 5, cell 1, empty'));
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('keeps the focus on the cell when the opponent or the AI moves', () => {
    function Match(): React.ReactElement {
      const [game, setGame] = useState(initGame());
      return (
        <>
          <button onClick={() => setGame((g) => gameEngineService.applyMove(g, g.activeSb ?? 0, 0).nextState)}>reply</button>
          <UltimateBoard game={game} canInteract onMove={(sb, c) => setGame((g) => gameEngineService.applyMove(g, sb, c).nextState)} {...COLORS} />
        </>
      );
    }
    render(<Match />);
    cell('Board 5, cell 5, empty').focus();
    fireEvent.click(cell('Board 5, cell 5, empty'));
    fireEvent.click(screen.getByText('reply'));
    cell('Board 5, cell 5, X').focus();
    fireEvent.click(screen.getByText('reply'));
    expect(cell('Board 5, cell 5, X')).toHaveFocus();
    expect(document.activeElement?.tagName).toBe('BUTTON');
  });

  it('does not take the arrow keys of anything outside the board', () => {
    render(<><input aria-label="chat" /><UltimateBoard game={initGame()} canInteract onMove={vi.fn()} {...COLORS} /></>);
    screen.getByLabelText('chat').focus();
    expect(press('ArrowRight')).toBe(true);
    expect(screen.getByLabelText('chat')).toHaveFocus();
  });
});

describe('moveOnBoard', () => {
  it('goes down to the next row of sub-boards and stops at the edges', () => {
    expect(moveOnBoard({ sb: 0, cell: 7 }, [1, 0])).toEqual({ sb: 3, cell: 1 });
    expect(moveOnBoard({ sb: 8, cell: 8 }, [0, 1])).toEqual({ sb: 8, cell: 8 });
  });
});
