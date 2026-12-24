import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';

const sendResign = vi.hoisted(() => vi.fn());
const requestRematch = vi.hoisted(() => vi.fn());
const saveMatch = vi.hoisted(() => vi.fn(async (m: unknown) => m));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useOnlineGame', () => ({
  useOnlineGame: () => ({ sendMove: vi.fn(), sendResign, requestRematch, sendChat: vi.fn(), cleanupRoom: vi.fn(), reset: vi.fn() }),
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { matches: { saveMatch, saveMatchMoves: async () => {} } }, isSupabaseConfigured: () => true,
}));

import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUserStore } from '@/stores/userStore';
import PlayPage from '../page';

const grid = (): HTMLElement => {
  const el = document.querySelector<HTMLElement>('.match-screen');
  if (!el) throw new Error('no grid');
  return el;
};

beforeEach(() => useGameStore.getState().startLocalGame('Ana', 'Luis', TIME_PRESETS.blitz));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  useSettingsStore.setState({ confirmResign: true });
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
});

// Narrow windows hide the side panels, so a dialog inside the grid could be
// hidden with them or push the board out of its column.
describe('PlayPage dialogs', () => {
  it('shows the resign confirmation outside the grid', () => {
    render(<PlayPage />);
    const panels = grid().children.length;
    fireEvent.click(screen.getByRole('button', { name: 'Resign' }));
    expect(grid()).not.toContainElement(screen.getByText('Resign Match?'));
    expect(grid().children).toHaveLength(panels);
  });

  it('shows the result outside the grid', () => {
    render(<PlayPage />);
    const panels = grid().children.length;
    act(() => useGameStore.getState().applyServerTermination('X', 'timeout'));
    expect(grid()).not.toContainElement(screen.getByRole('dialog'));
    expect(grid().children).toHaveLength(panels);
  });
});

describe('PlayPage resign', () => {
  const resign = (): void => { fireEvent.click(screen.getByRole('button', { name: 'Resign' })); };

  it('asks first only when the setting is on', () => {
    const ended = (): boolean => useGameStore.getState().gameWinner !== null;
    render(<PlayPage />);
    resign();
    expect(screen.getByText('Resign Match?')).toBeInTheDocument();
    expect(ended()).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    act(() => useSettingsStore.setState({ confirmResign: false }));
    resign();
    expect(screen.queryByText('Resign Match?')).not.toBeInTheDocument();
    expect(ended()).toBe(true);
  });

  it('always asks online, where it is a loss for real', () => {
    useSettingsStore.setState({ confirmResign: false });
    useGameStore.getState().startOnlineGame('Ana', 'Luis', TIME_PRESETS.blitz);
    render(<PlayPage />);
    resign();
    expect(sendResign).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Resign' }));
    expect(sendResign).toHaveBeenCalledTimes(1);
  });
});

describe('PlayPage result', () => {
  it('shows and saves the same played time, then offers a rematch', async () => {
    vi.useFakeTimers();
    useUserStore.setState({ session: { userId: 'u1' } as never });
    render(<PlayPage />);
    act(() => { vi.advanceTimersByTime(90_000); });
    act(() => useGameStore.getState().resignLocalGame());

    expect(screen.getByText('01:30')).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save match' })); });
    expect(saveMatch).toHaveBeenCalledWith(expect.objectContaining({ durationSeconds: 90, playerXId: 'u1', playerOId: null }));

    fireEvent.click(screen.getByRole('button', { name: 'Rematch' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Luis vs Ana' })).toBeInTheDocument();
    act(() => useGameStore.getState().resignLocalGame());
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save match' })); });
    expect(saveMatch).toHaveBeenLastCalledWith(expect.objectContaining({ playerXId: null, playerOId: 'u1' }));
    useUserStore.setState({ session: null });
  });

  it('online, asks the rival for the rematch and opens the result again for their request', () => {
    useGameStore.getState().startOnlineGame('Ana', 'Luis', TIME_PRESETS.blitz);
    useNetworkStore.setState({ mySide: 'X' });
    useGameStore.getState().applyServerTermination('X', 'timeout');
    render(<PlayPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Rematch' }));
    expect(requestRematch).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().gameWinner).toBe('X');

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => useNetworkStore.getState().setRivalRematch('asked'));
    expect(screen.getByText('Luis wants to play again')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept rematch' })).toBeEnabled();
    act(() => useNetworkStore.getState().setRivalRematch('left'));
    expect(screen.getByRole('button', { name: 'Rematch' })).toBeDisabled();
    act(() => useNetworkStore.getState().reset());
  });
});

it('lists every move of a long match', () => {
  for (let i = 0; i < 30; i++) {
    const { game, makeMove } = useGameStore.getState();
    const sb = game.activeSb ?? game.sb.findIndex((b) => b.winner === null);
    makeMove(sb, game.sb[sb].cells.lastIndexOf(null));
  }
  expect(useGameStore.getState().game.history).toHaveLength(30);
  render(<PlayPage />);
  const list = screen.getByTestId('move-list');
  expect(within(list).getAllByText(/^\d+\.$/)).toHaveLength(15);
  expect(list).toHaveTextContent(/^1\.A9/);
});
