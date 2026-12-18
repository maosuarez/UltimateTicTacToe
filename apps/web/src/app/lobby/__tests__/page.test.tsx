import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

const push = vi.fn();
const api = { sendReady: vi.fn(), sendStartGame: vi.fn(), sendChat: vi.fn(), retryConnection: vi.fn(), cleanupRoom: vi.fn(), reset: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/hooks/useOnlineGame', () => ({ useOnlineGame: () => api }));

import { useNetworkStore } from '@/stores/network.store';
import type { ConnectionFailure, ConnectionStatus } from '@/types/network.types';
import LobbyPage from '../page';

const player = (playerId: string, isHost: boolean) =>
  ({ playerId, name: playerId, side: isHost ? 'X' as const : 'O' as const, isHost, ready: !isHost, elo: 0, ping: 0 });

function renderRoom(status: ConnectionStatus, failure: ConnectionFailure | null = null, isHost = true): void {
  useNetworkStore.getState().reset();
  useNetworkStore.setState({
    status, failure, isHost, roomCode: 'ABC-DEF', myName: 'me', myPlayerId: 'me', players: [player('me', isHost), player('other', !isHost)],
  });
  render(<LobbyPage />);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LobbyPage connection states', () => {
  it.each<[ConnectionStatus, string]>([
    ['idle', 'Connecting…'], ['connecting', 'Connecting…'], ['disconnected', 'Reconnecting…'], ['connected', 'Online'],
  ])('%s shows "%s"', (status, label) => {
    renderRoom(status);
    expect(screen.getAllByText(label)[0]).toHaveClass('chip');
    if (status !== 'connected') expect(screen.queryByText(/^online$/i)).not.toBeInTheDocument();
  });

  it.each<[ConnectionFailure, ConnectionStatus, string, string, string]>([
    ['config', 'error', 'Could not connect to the room', 'Leave Room', '/'],
    ['broker', 'error', 'Could not connect to the room', 'Leave Room', '/'],
    ['no_host', 'connected', 'Room not found or host is away', 'Back to Join', '/join'],
  ])('%s offers retry and leave, never "Online"', (failure, status, title, leave, href) => {
    renderRoom(status, failure);
    expect(screen.getByRole('alert')).toHaveTextContent(title);
    expect(screen.getByText('ABC-DEF')).toBeInTheDocument();
    expect(screen.queryByText(/^online$/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(api.retryConnection).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: leave }));
    expect(api.reset).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith(href);
  });

  it('enables start, ready and chat only while connected', () => {
    for (const status of ['connected', 'disconnected'] as const) {
      const enabled = status === 'connected';
      renderRoom(status);
      expect(screen.getByRole<HTMLButtonElement>('button', { name: /start match/i }).disabled).toBe(!enabled);
      expect(screen.getByPlaceholderText<HTMLInputElement>('Type a message...').disabled).toBe(!enabled);
      cleanup();
      renderRoom(status, null, false);
      act(() => useNetworkStore.getState().setPlayerReady('me', true));
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Not Ready' }).disabled).toBe(!enabled);
      cleanup();
    }
  });

  it('tells the host when the room is not listed', () => {
    renderRoom('connected');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    act(() => useNetworkStore.setState({ listingFailed: true }));
    expect(screen.getByRole('status')).toHaveTextContent('could not be added to the public list');
  });
});
