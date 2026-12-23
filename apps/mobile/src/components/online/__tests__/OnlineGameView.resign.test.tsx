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
jest.mock('../../game/Board', () => ({ Board: () => null }));
jest.mock('../../game/Mark', () => ({ Mark: () => null }));
jest.mock('../../../services/supabase.service', () => ({ supabaseService: {}, isSupabaseConfigured: () => false }));
jest.mock('../RatedBadge', () => ({ RatedBadge: () => null, RatedMismatch: () => null }));

import { OnlineGameView } from '../OnlineGameView';
import { runBackInterceptors } from '../../../utils/backRegistry';
import { usePrefsStore } from '../../../stores/prefsStore';
import { initGame } from '@ultimate-tricki/game-core';

const onResign = jest.fn();
const view = () => (
  <OnlineGameView game={initGame()} mySide="X" playerX="A" playerO="B" timeX={300} timeO={300} unlimited={false}
    status="connected" onMove={jest.fn()} onTick={jest.fn()} onChat={jest.fn()} onResign={onResign} />
);
const press = async (text: string): Promise<void> => { await act(async () => { fireEvent.press(screen.getByText(text)); }); };
/** Resign is the last of the match options; the question waits for them to close on iOS. */
const askToResign = async (): Promise<void> => {
  await press('Options');
  await press('Resign');
  await act(async () => { await new Promise((r) => setTimeout(r, 450)); });
};

beforeEach(() => jest.clearAllMocks());

describe('OnlineGameView Resign', () => {
  it('asks first; keep playing resigns nothing', async () => {
    await render(view());
    await askToResign();
    expect(screen.getByText('Resign this match?')).toBeTruthy();
    await press('Keep playing');
    expect(screen.queryByText('Resign this match?')).toBeNull();
    expect(onResign).not.toHaveBeenCalled();
  });

  it('confirming resigns once', async () => {
    await render(view());
    await askToResign();
    await act(async () => { fireEvent.press(screen.getByText('Resign')); });
    expect(onResign).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Resign this match?')).toBeNull();
  });

  it('resigns at once when the player chose not to be asked', async () => {
    usePrefsStore.setState({ confirmResign: false });
    await render(view());
    await askToResign();
    expect(screen.queryByText('Resign this match?')).toBeNull();
    expect(onResign).toHaveBeenCalledTimes(1);
    usePrefsStore.setState({ confirmResign: true });
  });

  it('Back closes the question and is consumed by it', async () => {
    await render(view());
    expect(runBackInterceptors()).toBe(false);
    await askToResign();
    await act(async () => { expect(runBackInterceptors()).toBe(true); });
    expect(screen.queryByText('Resign this match?')).toBeNull();
    expect(onResign).not.toHaveBeenCalled();
  });

  it('closes when the view goes away because the match ended', async () => {
    const { unmount } = await render(view());
    await askToResign();
    await act(async () => { unmount(); });
    expect(screen.queryByText('Resign this match?')).toBeNull();
    expect(runBackInterceptors()).toBe(false);
  });
});
