// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useNetworkStore } from '@/stores/network.store';
import { ViewLobby } from '../LobbyPage';

const player = (playerId: string, isHost: boolean) =>
  ({ playerId, name: playerId, side: isHost ? 'X' as const : 'O' as const, isHost, ready: false, elo: 0, ping: 0 });

afterEach(cleanup);

describe('ViewLobby', () => {
  it('lets the host start a private match once the joiner is ready', () => {
    const onStartGame = vi.fn();
    useNetworkStore.setState({
      status: 'connected', isHost: true, isPublic: false, roomCode: 'ABC-DEF', myName: 'me', myPlayerId: 'me',
      players: [player('me', true), player('other', false)],
    });
    render(<ViewLobby navigate={vi.fn()} blueColor="#00f" redColor="#f00" onStartGame={onStartGame} />);
    const start = screen.getByRole<HTMLButtonElement>('button', { name: /start/i });
    expect(start.disabled).toBe(true);
    act(() => useNetworkStore.getState().setPlayerReady('other', true));
    expect(start.disabled).toBe(false);
    fireEvent.click(start);
    expect(onStartGame).toHaveBeenCalledTimes(1);
  });
});
