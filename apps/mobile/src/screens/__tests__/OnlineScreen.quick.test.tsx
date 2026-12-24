// A match with no questions: joins a waiting room with the same time or opens one.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = { Text: host('Text'), ScrollView: host('View'), KeyboardAvoidingView: host('View') };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
let mockMenuShown = false;
jest.mock('../../components/online/OnlineMenu', () => ({ OnlineMenu: () => { mockMenuShown = true; return null; } }));
let mockLobby: { onLeave: () => void } | null = null;
jest.mock('../../components/online/RoomLobby', () => ({ RoomLobby: (p: { onLeave: () => void }) => { mockLobby = p; return null; } }));
const mockList = jest.fn();
const mockConfigured = jest.fn(() => true);
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { rooms: { listWaiting: () => mockList() }, profile: { getProfile: async () => ({ username: 'nova', rating: 1300 }) } },
  isSupabaseConfigured: () => mockConfigured(),
}));
const mockCreate = jest.fn();
const mockJoin = jest.fn();
let mockStart: () => void = () => undefined;
jest.mock('../../hooks/useOnlineGame', () => {
  const store = () => jest.requireActual('../../stores/network.store').useNetworkStore;
  return {
    useOnlineGame: (onStart: () => void) => ({
      ...(mockStart = onStart, {}),
      createRoom: (...a: unknown[]) => { mockCreate(...a); store().setState({ roomCode: 'MINE', isHost: true }); },
      joinRoom: (...a: unknown[]) => { mockJoin(...a); store().setState({ roomCode: a[0], failure: null }); },
      cleanupRoom: jest.fn(),
      reset: () => store().getState().reset(),
    }),
  };
});
let mockResult: { onNewRival: () => void } | null = null;
jest.mock('../../components/online/OnlineResultView', () => ({ OnlineResultView: (p: { onNewRival: () => void }) => { mockResult = p; return null; } }));
jest.mock('../../hooks/useOnlineResultSave', () => ({ useOnlineResultSave: () => 'idle' }));
jest.mock('../../hooks/useOnlineRatingResult', () => ({ useOnlineRatingResult: () => null }));

import { timed } from '@ultimate-tricki/game-core';
import { OnlineScreen } from '../OnlineScreen';
import { useHomeStore } from '../../stores/homeStore';
import { useGameStore } from '../../stores/gameStore';
import { useNetworkStore } from '../../stores/network.store';
import { useUserStore } from '../../stores/userStore';

const room = (code: string, more: object = {}): object => ({ code, isPublic: true, baseSeconds: 300, hostId: 'other', ...more });
const account = { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false };
const onNavigate = jest.fn();
const open = async (): Promise<void> => { await render(<OnlineScreen quick onNavigate={onNavigate} />); await act(async () => {}); };
const hostGone = (): Promise<void> => act(async () => { useNetworkStore.getState().setFailure('no_host'); });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockConfigured.mockReturnValue(true);
  mockMenuShown = false;
  mockLobby = null;
  useNetworkStore.getState().reset();
  useHomeStore.setState({ onlineChoice: 'blitz' });
  useUserStore.setState({ session: account, isGuest: false, guestName: null });
});

describe('quick match', () => {
  it('joins a public room with the same time, never one of its own', async () => {
    mockList.mockResolvedValue([room('OWN', { hostId: 'u1' }), room('TEN', { baseSeconds: 600 }), room('PRIV', { isPublic: false }), room('GOOD'), room('LATER')]);
    await open();
    expect(mockJoin.mock.calls).toEqual([['GOOD', 'nova']]);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockMenuShown).toBe(false);
  });

  it.each([['blitz', 300, 3], ['rapid', 600, 5]] as const)('opens a public %s room of %i+%i seconds when none waits', async (onlineChoice, seconds, increment) => {
    useHomeStore.setState({ onlineChoice });
    mockList.mockResolvedValue([]);
    await open();
    expect(mockCreate.mock.calls).toEqual([['nova', true, 1300, timed(seconds, increment), true]]);
  });

  it('opens a room when the list cannot be read', async () => {
    mockList.mockRejectedValue(new Error('offline'));
    await open();
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('passes over rooms whose host is gone, and after two opens its own', async () => {
    mockList.mockResolvedValue([room('A'), room('B'), room('C')]);
    await open();
    await hostGone();
    expect(mockJoin.mock.calls.map(([code]) => code)).toEqual(['A', 'B']);
    await hostGone();
    expect(mockJoin).toHaveBeenCalledTimes(2);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('cancelling the search goes home and opens nothing afterwards', async () => {
    let answer: (rooms: object[]) => void = () => undefined;
    mockList.mockReturnValue(new Promise((r) => { answer = r; }));
    await open();
    expect(screen.getByText('Looking for an opponent…')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(onNavigate).toHaveBeenCalledWith('home');
    await screen.unmount();
    await act(async () => { answer([room('A')]); });
    expect(mockJoin).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('leaving the room goes home instead of searching again', async () => {
    mockList.mockResolvedValue([]);
    await open();
    await act(async () => { mockLobby?.onLeave(); });
    expect(onNavigate).toHaveBeenCalledWith('home');
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('shows the menu when there is no cloud to search in', async () => {
    mockConfigured.mockReturnValue(false);
    useUserStore.setState({ session: null, isGuest: true, guestName: 'G' });
    await open();
    expect(mockMenuShown).toBe(true);
    expect(mockList).not.toHaveBeenCalled();
  });
});

describe('New opponent', () => {
  it('leaves the finished match and looks for another with the same time, every time it is asked', async () => {
    mockList.mockResolvedValue([]);
    await open();
    for (let round = 1; round <= 2; round++) {
      await act(async () => {
        useNetworkStore.setState({ phase: 'playing', mySide: 'X', timeControl: timed(300) });
        useGameStore.getState().startOnlineGame('nova', 'Bea', timed(300));
        useGameStore.getState().applyServerTermination('X', 'resignation');
        mockStart();
      });
      await act(async () => { mockResult?.onNewRival(); });
      await act(async () => {});
      expect(mockCreate).toHaveBeenCalledTimes(1 + round);
      expect(mockCreate).toHaveBeenLastCalledWith('nova', true, 1300, timed(300), true);
      expect(useGameStore.getState().gameWinner).toBeNull();
    }
  });
});
