// What a player sees and can do during an online match: cards, chat, options and connection.
import { render, act, screen, fireEvent, within } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = {
    Text: host('Text'), ScrollView: host('View'), Switch: host('Switch'),
    Modal: (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null),
  };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
jest.mock('../../../services/supabase.service', () => ({
  supabaseService: { profile: { getProfile: async (id: string) => ({ avatarUrl: null, rating: id === 'me' ? 1240 : 1265 }) } },
  isSupabaseConfigured: () => true,
}));

import { initGame } from '@ultimate-tricki/game-core';
import { OnlineGameView } from '../OnlineGameView';
import { useNetworkStore } from '../../../stores/network.store';
import { usePrefsStore } from '../../../stores/prefsStore';

const onMove = jest.fn();
const onChat = jest.fn();
const view = (over: Partial<React.ComponentProps<typeof OnlineGameView>> = {}) => (
  <OnlineGameView game={initGame()} mySide="X" playerX="Mao" playerO="Leo" timeX={252} timeO={227} unlimited={false}
    status="connected" onMove={onMove} onTick={jest.fn()} onChat={onChat} onResign={jest.fn()} {...over} />
);
const press = async (el: Parameters<typeof fireEvent.press>[0]): Promise<void> => { await act(async () => { fireEvent.press(el); }); };
const card = (side: 'X' | 'O') => within(screen.getByTestId(`player-${side}`));

beforeEach(() => {
  jest.clearAllMocks();
  useNetworkStore.getState().reset();
  useNetworkStore.setState({ myUserId: 'me', opponentUserId: 'rival' });
  usePrefsStore.setState({ confirmMoves: false });
});

describe('OnlineGameView', () => {
  it('shows the turn on the card of who plays and the rating on the other', async () => {
    await render(view());
    await act(async () => {});
    expect(card('X').getByText('Your turn')).toBeTruthy();
    expect(card('X').getByText('04:12')).toBeTruthy();
    expect(card('O').getByText('1265')).toBeTruthy();
    expect(screen.queryByTestId('clock-low')).toBeNull();
  });

  it('warns about low time, never without a clock', async () => {
    const { rerender } = await render(view({ timeX: 30 }));
    expect(card('X').getByTestId('clock-low')).toBeTruthy();
    await rerender(view({ timeX: 0, unlimited: true }));
    expect(screen.queryByTestId('clock-low')).toBeNull();
    expect(card('X').getByText('∞')).toBeTruthy();
  });

  it('while offline says so, takes no move and closes the chat, but Options still opens', async () => {
    await render(view({ status: 'disconnected' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    await press(screen.getByTestId('cell-4-4'));
    await press(screen.getByText('Chat'));
    expect(onMove).not.toHaveBeenCalled();
    expect(screen.queryByText('Nice move')).toBeNull();
    await press(screen.getByText('Options'));
    expect(screen.getByText('Resign')).toBeTruthy();
  });

  it('sends the code of a phrase and closes the list', async () => {
    await render(view());
    await press(screen.getByText('Chat'));
    await press(screen.getByText('Nice move'));
    expect(onChat).toHaveBeenCalledWith('niceMove');
    expect(screen.queryByText('Nice move')).toBeNull();
  });

  it('shows a new message beside its sender for a moment, not the ones from the lobby', async () => {
    useNetworkStore.getState().receiveChat('Leo', 'luck');
    await render(view());
    expect(screen.queryByTestId('bubble-top')).toBeNull();
    await act(async () => {
      useNetworkStore.setState((s) => ({ chatItems: [...s.chatItems, { kind: 'msg', at: 1, from: 'Leo', code: 'happy', mine: false }] }));
    });
    expect(within(screen.getByTestId('bubble-top')).getByLabelText('Happy')).toBeTruthy();
    expect(screen.queryByTestId('bubble-bottom')).toBeNull();
    await act(async () => { await new Promise((r) => setTimeout(r, 3100)); });
    expect(screen.queryByTestId('bubble-top')).toBeNull();
  });

  it('with "confirm each move" the first tap only chooses', async () => {
    usePrefsStore.setState({ confirmMoves: true });
    await render(view());
    await press(screen.getByTestId('cell-4-4'));
    expect(onMove).not.toHaveBeenCalled();
    await press(screen.getByTestId('cell-4-5'));
    expect(onMove).not.toHaveBeenCalled();
    await press(screen.getByTestId('cell-4-5'));
    expect(onMove).toHaveBeenCalledWith(4, 5);
  });
});
