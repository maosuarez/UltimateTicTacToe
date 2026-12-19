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
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {},
  isSupabaseConfigured: () => false,
  newId: () => 'id',
}));

import { LocalPlayScreen } from '../LocalPlayScreen';
import { useGameStore } from '../../stores/gameStore';
import { runBackInterceptors } from '../../utils/backRegistry';
import { timed } from '@ultimate-tricki/game-core';

const back = async (): Promise<boolean> => {
  let r = false;
  await act(async () => { r = runBackInterceptors(); });
  return r;
};

beforeEach(() => {
  useGameStore.getState().resetGame();
});

describe('LocalPlayScreen Back', () => {
  it('on the setup form leaves Back to the app', async () => {
    await render(<LocalPlayScreen onNavigate={jest.fn()} />);
    expect(await back()).toBe(false);
  });

  it('in a game with moves asks first; staying changes nothing', async () => {
    const nav = jest.fn();
    useGameStore.getState().startLocalGame('A', 'B', timed(300));
    useGameStore.getState().makeMove(4, 4);
    await render(<LocalPlayScreen onNavigate={nav} />);
    expect(await back()).toBe(true);
    expect(screen.getByText('Leave this game?')).toBeTruthy();
    // Back with the dialog open closes the dialog first.
    expect(await back()).toBe(true);
    expect(screen.queryByText('Leave this game?')).toBeNull();
    expect(nav).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByText('← Home')); });
    await act(async () => { fireEvent.press(screen.getByText('Keep playing')); });
    expect(nav).not.toHaveBeenCalled();
    expect(useGameStore.getState().isActive).toBe(true);
    expect(useGameStore.getState().game.history).toHaveLength(1);
  });

  it('leaving ends the game and goes home', async () => {
    const nav = jest.fn();
    useGameStore.getState().startLocalGame('A', 'B', timed(300));
    useGameStore.getState().makeMove(4, 4);
    await render(<LocalPlayScreen onNavigate={nav} />);
    await back();
    await act(async () => { fireEvent.press(screen.getByText('Leave')); });
    expect(nav).toHaveBeenCalledWith('home');
    expect(useGameStore.getState().isActive).toBe(false);
  });

  it('does not ask on an empty board', async () => {
    const nav = jest.fn();
    useGameStore.getState().startLocalGame('A', 'B', timed(300));
    await render(<LocalPlayScreen onNavigate={nav} />);
    expect(await back()).toBe(true);
    expect(nav).toHaveBeenCalledWith('home');
    expect(screen.queryByText('Leave this game?')).toBeNull();
  });

  it('does not ask once the game has ended, and closes the dialog if it ends under it', async () => {
    const nav = jest.fn();
    useGameStore.getState().startLocalGame('A', 'B', timed(300));
    useGameStore.getState().makeMove(4, 4);
    await render(<LocalPlayScreen onNavigate={nav} />);
    await back();
    expect(screen.getByText('Leave this game?')).toBeTruthy();
    await act(async () => { useGameStore.getState().applyServerTermination('X', 'resignation'); });
    expect(screen.queryByText('Leave this game?')).toBeNull();
    expect(screen.getByText('X (A) won')).toBeTruthy();
    expect(nav).not.toHaveBeenCalled();
    expect(await back()).toBe(true);
    expect(nav).toHaveBeenCalledWith('home');
  });
});
