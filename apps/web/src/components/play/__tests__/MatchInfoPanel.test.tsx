import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import '@/services/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import { timed } from '@ultimate-tricki/game-core';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { MatchInfoPanel } from '../MatchInfoPanel';

afterEach(() => { cleanup(); useGameStore.getState().resetGame(); });

describe('MatchInfoPanel', () => {
  it('local: the mode appears once and no latency or connection claims', () => {
    useGameStore.getState().startLocalGame('Ana', 'Leo', timed(300, 3));
    const { container } = render(<MatchInfoPanel />);
    expect(screen.getAllByText('Local')).toHaveLength(1);
    expect(container.textContent).not.toMatch(/0 ms|Zero latency|LOCAL|local match/);
    expect(screen.queryByText('Connected')).not.toBeInTheDocument();
  });

  it('online: the mode and the real connection state, no invented latency', () => {
    useGameStore.getState().startLocalGame('Ana', 'Leo', timed(300, 3));
    useGameStore.setState({ mode: 'online' });
    useNetworkStore.setState({ status: 'connected' });
    const { container } = render(<MatchInfoPanel />);
    expect(screen.getAllByText('Online')).toHaveLength(1);
    expect(screen.getByText('Connected')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\bms\b|live|Peer-to-peer/);
    cleanup();
    useNetworkStore.setState({ status: 'connecting' });
    render(<MatchInfoPanel />);
    expect(screen.getByText('Connecting…')).toBeInTheDocument();
  });
});
