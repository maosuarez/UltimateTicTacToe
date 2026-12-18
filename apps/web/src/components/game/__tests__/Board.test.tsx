import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { initGame } from '@ultimate-tricki/game-core';
import { applyMove } from '@/services/game-engine.service';

const rendered: number[] = [];
vi.mock('../Cell', async (importOriginal) => {
  const { Cell } = await importOriginal<typeof import('../Cell')>();
  return {
    Cell: (props: React.ComponentProps<typeof Cell>) => {
      if (props.cellIdx === 0) rendered.push(props.sbIdx);
      return <Cell {...props} />;
    },
  };
});

import { Board } from '../Board';
import { moveOnBoard } from '@/hooks/useBoardKeyboard';

beforeEach(() => { rendered.length = 0; });
afterEach(cleanup);

const cell = (name: string): HTMLElement => screen.getByRole('button', { name });

describe('Board', () => {
  it('names cells by board, position and content, and sub-boards by state', () => {
    render(<Board game={applyMove(initGame(), 0, 4).nextState} canInteract onMove={vi.fn()} />);
    expect(cell('Board 1, cell 5, X')).toHaveAttribute('aria-disabled', 'true');
    expect(cell('Board 5, cell 1, empty')).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByRole('group', { name: 'Board 5, playable' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Board 2' })).toBeInTheDocument();
  });

  it('has one tab stop, on a playable cell', () => {
    render(<Board game={applyMove(initGame(), 0, 4).nextState} canInteract onMove={vi.fn()} />);
    const stops = screen.getAllByRole('button').filter((b) => b.tabIndex === 0);
    expect(stops).toEqual([cell('Board 5, cell 1, empty')]);
  });

  it('moves with the arrow keys across sub-boards and takes the tab stop along', () => {
    render(<Board game={initGame()} canInteract onMove={vi.fn()} />);
    cell('Board 1, cell 3, empty').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(cell('Board 2, cell 1, empty')).toHaveFocus();
    expect(cell('Board 2, cell 1, empty').tabIndex).toBe(0);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(cell('Board 2, cell 1, empty')).toHaveFocus();
  });

  it('plays only playable cells', () => {
    const onMove = vi.fn();
    render(<Board game={applyMove(initGame(), 0, 4).nextState} canInteract onMove={onMove} />);
    fireEvent.click(cell('Board 1, cell 1, empty'));
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.click(cell('Board 5, cell 1, empty'));
    expect(onMove).toHaveBeenCalledWith(4, 0);
  });

  it('renders again only the sub-boards a move changes', () => {
    const before = applyMove(initGame(), 4, 0).nextState;
    const { rerender } = render(<Board game={before} canInteract onMove={() => {}} />);
    rendered.length = 0;
    rerender(<Board game={applyMove(before, 0, 8).nextState} canInteract onMove={() => {}} />);
    // Played board, next board, and the one that loses the last-move mark.
    expect([...new Set(rendered)].sort()).toEqual([0, 4, 8]);
  });
});

describe('moveOnBoard', () => {
  it('goes down to the next row of sub-boards and stops at the edges', () => {
    expect(moveOnBoard({ sb: 0, cell: 7 }, [1, 0])).toEqual({ sb: 3, cell: 1 });
    expect(moveOnBoard({ sb: 8, cell: 8 }, [0, 1])).toEqual({ sb: 8, cell: 8 });
  });
});
