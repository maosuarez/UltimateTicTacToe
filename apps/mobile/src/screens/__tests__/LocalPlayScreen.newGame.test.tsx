import { render, act, screen, fireEvent } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  const TextInput = (p: Record<string, unknown>) => createElement('TextInput', p);
  // Modal pulls in the native renderer, which this environment cannot load.
  const Modal = (p: { visible: boolean; children: unknown }) => (p.visible ? createElement('Modal', p) : null);
  // FormScreen's ScrollView and KeyboardAvoidingView need it too.
  const ScrollView = (p: Record<string, unknown>) => createElement('View', p);
  const KeyboardAvoidingView = (p: Record<string, unknown>) => createElement('View', p);
  const stand: Record<string, unknown> = { Text, TextInput, Modal, ScrollView, KeyboardAvoidingView };
  return new Proxy(actual, {
    get: (target, key) => (typeof key === 'string' && key in stand ? stand[key] : target[key as keyof typeof target]),
  });
});
jest.mock('../../components/game/Board', () => ({ Board: () => null }));
jest.mock('../../components/game/Mark', () => ({ Mark: () => null }));
jest.mock('../../services/supabase.service', () => ({ supabaseService: {}, isSupabaseConfigured: () => false, newId: () => 'id' }));

import { LocalPlayScreen } from '../LocalPlayScreen';
import { useGameStore } from '../../stores/gameStore';
import { useOpeningStore } from '../../stores/opening.store';
import { runBackInterceptors } from '../../utils/backRegistry';
import { timed } from '@ultimate-tricki/game-core';

const press = async (text: string): Promise<void> => { await act(async () => { fireEvent.press(screen.getByText(text)); }); };

beforeEach(() => {
  useGameStore.getState().resetGame();
  useGameStore.getState().startLocalGame('A', 'B', timed(300));
});

describe('LocalPlayScreen New game', () => {
  it('asks during a game; cancelling leaves the game exactly as it was', async () => {
    useGameStore.getState().makeMove(4, 4);
    const before = useGameStore.getState();
    await render(<LocalPlayScreen onNavigate={jest.fn()} />);
    await press('New game');
    expect(screen.getByText('Start a new game?')).toBeTruthy();
    await press('Keep playing');
    expect(screen.queryByText('Start a new game?')).toBeNull();
    const after = useGameStore.getState();
    expect(after.isActive).toBe(true);
    expect(after.game).toBe(before.game);
    expect(after.timeX).toBe(before.timeX);
    expect(after.timeO).toBe(before.timeO);
  });

  it('confirming empties the board and keeps the players', async () => {
    useGameStore.getState().makeMove(4, 4);
    await render(<LocalPlayScreen onNavigate={jest.fn()} />);
    await press('New game');
    await act(async () => { fireEvent.press(screen.getAllByText('New game')[1]); });
    expect(useGameStore.getState()).toMatchObject({ isActive: true, playerX: 'A', playerO: 'B' });
    expect(useGameStore.getState().game.history).toHaveLength(0);
  });

  it('keeps the rival in a game against a bot', async () => {
    useOpeningStore.setState({ ai: -10 });
    useGameStore.getState().startAiGame('A', 'hard');
    await render(<LocalPlayScreen vsBot onNavigate={jest.fn()} />);
    await press('New game');
    expect(useGameStore.getState()).toMatchObject({ isActive: true, mode: 'ai', botLevel: 'hard', playerX: 'A' });
  });

  it('Back closes the question without leaving the game', async () => {
    useGameStore.getState().makeMove(4, 4);
    await render(<LocalPlayScreen onNavigate={jest.fn()} />);
    await press('New game');
    await act(async () => { expect(runBackInterceptors()).toBe(true); });
    expect(screen.queryByText('Start a new game?')).toBeNull();
    expect(screen.queryByText('Leave this game?')).toBeNull();
    expect(useGameStore.getState().isActive).toBe(true);
  });

  it('does not ask on an empty board', async () => {
    await render(<LocalPlayScreen onNavigate={jest.fn()} />);
    await press('New game');
    expect(screen.queryByText('Start a new game?')).toBeNull();
    expect(useGameStore.getState()).toMatchObject({ isActive: true, playerX: 'A', playerO: 'B' });
  });

  it('does not ask once the game has ended, and closes the question if it ends under it', async () => {
    useGameStore.getState().makeMove(4, 4);
    await render(<LocalPlayScreen onNavigate={jest.fn()} />);
    await press('New game');
    await act(async () => { useGameStore.getState().applyServerTermination('X', 'resignation'); });
    expect(screen.queryByText('Start a new game?')).toBeNull();
    // The summary offers Rematch instead, with no question.
    expect(screen.queryByText('New game')).toBeNull();
    await press('Rematch');
    expect(screen.queryByText('Start a new game?')).toBeNull();
    expect(useGameStore.getState().isActive).toBe(true);
    expect(useGameStore.getState().gameWinner).toBeNull();
  });
});
