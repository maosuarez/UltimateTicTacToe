import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { timed } from '@ultimate-tricki/game-core';
import { useGameStore } from '@/stores/gameStore';
import { PlayerBar } from '../PlayerBar';

afterEach(() => { cleanup(); useGameStore.getState().resetGame(); });

describe('PlayerBar', () => {
  it('shows both names, clocks and captured boards', () => {
    useGameStore.getState().startLocalGame('Ana', 'Leo', timed(300, 3));
    useGameStore.setState({ timeO: 61 });
    render(<PlayerBar />);
    const [x, o] = [...screen.getByTestId('player-bar').children];
    expect(x).toHaveTextContent('Ana');
    expect(x).toHaveTextContent('05:00');
    expect(o).toHaveTextContent('Leo');
    expect(o).toHaveTextContent('01:01');
    expect(o).toHaveTextContent('0 boards');
  });
});
