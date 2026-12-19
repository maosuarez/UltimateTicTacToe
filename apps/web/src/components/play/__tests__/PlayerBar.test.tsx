import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { timed } from '@ultimate-tricki/game-core';
import '@/services/i18n';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { PlayerBar } from '../PlayerBar';

afterEach(() => { cleanup(); useGameStore.getState().resetGame(); useNetworkStore.getState().reset(); });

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

  it('says whether an online match is rated, and says nothing for a local one', () => {
    useGameStore.getState().startLocalGame('Ana', 'Leo', timed(300, 3));
    const { unmount } = render(<PlayerBar />);
    expect(screen.queryByTestId('rated-chip')).toBeNull();
    unmount();
    useGameStore.getState().startOnlineGame('Ana', 'Leo', timed(300, 3));
    useNetworkStore.setState({ rated: false, myUserId: 'a', opponentUserId: 'b' });
    render(<PlayerBar />);
    expect(screen.getByTestId('rated-chip')).toHaveTextContent('Casual');
  });
});
