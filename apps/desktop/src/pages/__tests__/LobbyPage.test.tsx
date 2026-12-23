// @vitest-environment jsdom
import '@/services/i18n';
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useNetworkStore } from '@/stores/network.store';
import { ViewLobby } from '../LobbyPage';

const player = (playerId: string, isHost: boolean) =>
  ({ playerId, name: playerId, side: isHost ? 'X' as const : 'O' as const, isHost, ready: false, elo: 0, ping: 0 });

afterEach(() => { cleanup(); useNetworkStore.getState().reset(); });

function renderLobby(over: Partial<React.ComponentProps<typeof ViewLobby>> = {}) {
  const props = { navigate: vi.fn(), blueColor: '#00f', redColor: '#f00', onStartGame: vi.fn(), onRetry: vi.fn(), onSendChat: vi.fn(), ...over };
  render(<ViewLobby {...props} />);
  return props;
}

function hostReady(over: Partial<ReturnType<typeof useNetworkStore.getState>> = {}) {
  useNetworkStore.setState({
    status: 'connected', isHost: true, isPublic: false, roomCode: 'ABC-DEF', myName: 'me', myPlayerId: 'me',
    players: [{ ...player('me', true), ready: true }, { ...player('other', false), ready: true }], ...over,
  });
}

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

  describe('connection states', () => {
    const room = { roomCode: 'ABC-DEF', myName: 'me', myPlayerId: 'me', isHost: true, players: [player('me', true)] };

    it('says connecting while the broker is being reached', () => {
      useNetworkStore.setState({ ...room, status: 'connecting' });
      renderLobby();
      expect(screen.getByTestId('connection-chip').textContent).toBe('Connecting…');
      expect(screen.queryByText('Online')).toBeNull();
    });

    it('says online once connected', () => {
      useNetworkStore.setState({ ...room, status: 'connected' });
      renderLobby();
      expect(screen.getByTestId('connection-chip').textContent).toBe('Online');
    });

    it('says reconnecting after the link drops, and does not offer to start', () => {
      hostReady({ status: 'disconnected' });
      renderLobby();
      expect(screen.getByTestId('connection-chip').textContent).toBe('Reconnecting…');
      expect(screen.getByRole<HTMLButtonElement>('button', { name: /start/i }).disabled).toBe(true);
    });

    it.each([['config', /could not be reached/i], ['broker', /did not respond/i]] as const)('shows a %s failure with the code and Retry, never Online', (failure, text) => {
      useNetworkStore.setState({ ...room, status: 'error', failure });
      const { onRetry } = renderLobby();
      expect(screen.getByRole('alert').textContent).toMatch(text);
      expect(screen.getByText('ABC-DEF')).toBeTruthy();
      expect(screen.queryByText('Online')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /retry/i }));
      expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it('shows room not found and goes back to Join', () => {
      useNetworkStore.setState({ ...room, isHost: false, status: 'connected', failure: 'no_host' });
      const { navigate } = renderLobby();
      expect(screen.getByText(/room not found/i)).toBeTruthy();
      expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /back to join/i }));
      expect(navigate).toHaveBeenCalledWith('join');
      expect(useNetworkStore.getState().roomCode).toBeNull();
    });
  });

  describe('Enter starts the match', () => {
    const enter = (target: Element | Window = window) => fireEvent.keyDown(target, { key: 'Enter' });

    it('starts once when enabled', () => {
      hostReady();
      const { onStartGame } = renderLobby();
      enter();
      expect(onStartGame).toHaveBeenCalledTimes(1);
    });

    it('does nothing while Start Match is disabled', () => {
      hostReady({ players: [player('me', true), player('other', false)] });
      const { onStartGame } = renderLobby();
      enter();
      expect(onStartGame).not.toHaveBeenCalled();
    });

    it('does nothing while the connection is down', () => {
      hostReady({ status: 'disconnected' });
      const { onStartGame } = renderLobby();
      enter();
      expect(onStartGame).not.toHaveBeenCalled();
    });

    it('does nothing on a chat phrase, which sends the message instead', () => {
      hostReady();
      const { onStartGame, onSendChat } = renderLobby();
      const phrase = screen.getByRole('button', { name: 'Nice move' });
      phrase.focus();
      enter(phrase);
      expect(onStartGame).not.toHaveBeenCalled();
      fireEvent.click(phrase);
      expect(onSendChat).toHaveBeenCalledWith('niceMove');
    });

    it('has nowhere to write free text in the chat', () => {
      hostReady();
      renderLobby();
      expect(screen.queryByRole('textbox')).toBeNull();
    });

    it('leaves Enter to the focused button, so Start Match does not run twice', () => {
      hostReady();
      const { onStartGame } = renderLobby();
      const start = screen.getByRole('button', { name: /start/i });
      start.focus();
      enter(start);
      expect(onStartGame).not.toHaveBeenCalled();
      fireEvent.click(start);
      expect(onStartGame).toHaveBeenCalledTimes(1);
    });
  });
});
