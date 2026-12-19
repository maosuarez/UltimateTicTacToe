// Joining a room that cannot be used: connecting, failed with Retry, room not found, and the way back.
import { render, act, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { GameMsg } from '../../types/network.types';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = { Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View') };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});

let mockMenu: { onJoin: (code: string, name: string) => void; onCreate: (name: string, isPublic: boolean, tc: { timeControl: unknown }, rated: boolean) => void } | null = null;
jest.mock('../../components/online/OnlineMenu', () => ({ OnlineMenu: (p: typeof mockMenu) => { mockMenu = p; return null; } }));
jest.mock('../../components/online/ProfileGate', () => ({ ProfileGate: () => null }));
jest.mock('../../components/online/ChatPanel', () => ({ ChatPanel: () => null }));
jest.mock('../../hooks/useMyUsername', () => ({ useMyUsername: () => ({ status: 'ready', username: 'mao', retry: jest.fn() }) }));
jest.mock('../../hooks/readMyRating', () => ({ readMyRating: async () => 0 }));

const mockWs = { msg: null as ((m: GameMsg) => void) | null, connect: jest.fn(), send: jest.fn(), disconnect: jest.fn() };
jest.mock('../../services/transport/ws.service', () => {
  class WsConnectError extends Error {
    reason: string;
    constructor(reason: string) { super(reason); this.reason = reason; }
  }
  return {
    WsConnectError,
    wsService: {
      connect: (...a: unknown[]) => mockWs.connect(...a), send: (...a: unknown[]) => mockWs.send(...a), disconnect: () => mockWs.disconnect(),
      joinGroup: jest.fn(),
      onMessage: (h: (m: GameMsg) => void) => { mockWs.msg = h; return () => undefined; },
      onStatus: () => () => undefined,
    },
  };
});
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { rooms: { create: jest.fn(), deleteAllWaitingForHost: jest.fn(), delete: jest.fn(), updateStatus: jest.fn() }, matches: {}, profile: { getProfile: async () => null } },
  isSupabaseConfigured: () => false,
  newId: () => `id-${Math.random().toString(16).slice(2)}`,
}));

import { OnlineScreen } from '../OnlineScreen';
import { WsConnectError } from '../../services/transport/ws.service';
import { JOIN_REPLY_TIMEOUT_MS } from '../../hooks/useOnlineGame';
import { useNetworkStore } from '../../stores/network.store';
import { useGameStore } from '../../stores/gameStore';
import { useUserStore } from '../../stores/userStore';
import { runBackInterceptors } from '../../utils/backRegistry';
import { colors } from '@ultimate-tricki/ui';
import { MIN_TOUCH } from '../../theme/touch';

const step = (ms: number): Promise<void> => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const joinRoom = async (): Promise<void> => { await act(async () => { mockMenu?.onJoin('ABC-DEF', 'Mao'); }); await step(0); };
const back = async (): Promise<boolean> => { let r = false; await act(async () => { r = runBackInterceptors(); }); return r; };
const failWith = (reason: 'config' | 'broker'): Error => new (WsConnectError as unknown as new (r: string) => Error)(reason);

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  mockWs.connect.mockReset().mockResolvedValue(undefined);
  mockWs.send.mockReset();
  mockWs.disconnect.mockReset();
  useGameStore.getState().resetGame();
  useNetworkStore.getState().reset();
  useUserStore.setState({ session: null, isGuest: true, guestName: 'G' });
  await render(<OnlineScreen onNavigate={jest.fn()} />);
  jest.useFakeTimers();
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('OnlineScreen lobby failures', () => {
  it('shows connecting, then looking for the host, while the room answers', async () => {
    let connected: () => void = () => undefined;
    mockWs.connect.mockReturnValue(new Promise<void>((r) => { connected = r; }));
    await joinRoom();
    expect(screen.getByText('Connecting…')).toBeTruthy();
    await act(async () => { connected(); });
    expect(screen.getByText('Looking for the room…')).toBeTruthy();
    expect(screen.queryByText('Waiting for an opponent to join…')).toBeNull();
  });

  it('a connection failure offers Retry with the same code; Retry connects once', async () => {
    mockWs.connect.mockRejectedValueOnce(failWith('broker'));
    await joinRoom();
    expect(screen.getByText('Could not connect to the room')).toBeTruthy();
    expect(screen.getByText('The game server did not respond. Check your network and try again.')).toBeTruthy();
    expect(screen.getByText('ABC-DEF')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Retry')); });
    expect(mockWs.connect).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Could not connect to the room')).toBeNull();
    expect(screen.getByText('ABC-DEF')).toBeTruthy();
  });

  it('an unknown code reports room not found after 10 s, with Back to Join', async () => {
    await joinRoom();
    await step(JOIN_REPLY_TIMEOUT_MS - 1);
    expect(screen.queryByText('Room not found or host is away')).toBeNull();
    await step(1);
    expect(screen.getByText('Room not found or host is away')).toBeTruthy();
    expect(screen.getByText('Nobody answered in this room. Check the code, or ask the host to open the room again.')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Back to Join')); });
    expect(useNetworkStore.getState()).toMatchObject({ roomCode: null, failure: null });
    expect(mockWs.disconnect).toHaveBeenCalled();
  });

  it('Android Back from the failed state leaves the room cleanly', async () => {
    mockWs.connect.mockRejectedValue(failWith('config'));
    await joinRoom();
    expect(screen.getByText('Could not connect to the room')).toBeTruthy();
    expect(await back()).toBe(true);
    expect(useNetworkStore.getState()).toMatchObject({ roomCode: null, failure: null, status: 'idle' });
    expect(mockWs.disconnect).toHaveBeenCalled();
    // Nothing reconnects later.
    await step(JOIN_REPLY_TIMEOUT_MS * 2);
    expect(mockWs.connect).toHaveBeenCalledTimes(1);
  });

  it('a host waiting alone sees no failure', async () => {
    await act(async () => { mockMenu?.onCreate('Mao', false, { timeControl: { unlimited: true, seconds: 0, increment: 0 } }, true); });
    await step(0);
    await step(JOIN_REPLY_TIMEOUT_MS * 3);
    expect(screen.getByText('Waiting for an opponent to join…')).toBeTruthy();
    expect(useNetworkStore.getState().failure).toBeNull();
  });

  it('failed-state controls are real touch targets and the reason uses the accessible colour', async () => {
    mockWs.connect.mockRejectedValue(failWith('broker'));
    await joinRoom();
    for (const label of ['Retry', 'Leave room']) {
      const btn = screen.getByText(label).parent;
      expect(StyleSheet.flatten(btn?.props.style).minHeight).toBeGreaterThanOrEqual(MIN_TOUCH);
    }
    const reason = screen.getByText(/did not respond/);
    expect(reason.props.accessibilityRole).toBe('alert');
    expect(StyleSheet.flatten(reason.props.style).color).toBe(colors.redHi);
  });
});
