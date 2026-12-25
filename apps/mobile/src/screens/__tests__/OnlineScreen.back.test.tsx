import { render, act, screen, fireEvent } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  // Modal pulls in the native renderer, which this environment cannot load.
  const Modal = (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null);
  const stand: Record<string, unknown> = { Text, Modal };
  return new Proxy(actual, {
    get: (target, key) => (typeof key === 'string' && key in stand ? stand[key] : target[key as keyof typeof target]),
  });
});

let mockLobbyProps: { onLeave: () => void } | null = null;
let mockGameMounts = 0;
jest.mock('../../components/online/OnlineMenu', () => ({ OnlineMenu: () => null }));
jest.mock('../../components/online/ProfileGate', () => ({ ProfileGate: () => null }));
jest.mock('../../components/online/RoomLobby', () => ({ RoomLobby: (p: { onLeave: () => void }) => { mockLobbyProps = p; return null; } }));
jest.mock('../../components/online/OnlineGameView', () => {
  const { useEffect } = jest.requireActual('react');
  return { OnlineGameView: () => { useEffect(() => { mockGameMounts++; }, []); return null; } };
});
jest.mock('../../components/online/OnlineResultView', () => {
  const { createElement } = jest.requireActual('react');
  return { OnlineResultView: () => createElement('Text', null, 'RESULT') };
});

jest.mock('../../services/supabase.service', () => ({
  supabaseService: { auth: { signInAnonymously: async () => ({ userId: 'g', isAnonymous: true }) }, profile: { getProfile: async () => ({ username: 'nova', rating: 1000 }) } },
  isSupabaseConfigured: () => true,
}));
const mockCleanup = jest.fn();
const mockReset = jest.fn();
jest.mock('../../hooks/useOnlineGame', () => ({
  useOnlineGame: (onStarted: () => void) => { mockStarted = onStarted; return { cleanupRoom: mockCleanup, reset: mockReset }; },
}));
let mockStarted: () => void = () => {};
jest.mock('../../hooks/useOnlineResultSave', () => ({ useOnlineResultSave: () => 'idle' }));
jest.mock('../../hooks/useOnlineRatingResult', () => ({ useOnlineRatingResult: () => null }));

import { OnlineScreen } from '../OnlineScreen';
import { useGameStore } from '../../stores/gameStore';
import { useNetworkStore } from '../../stores/network.store';
import { useUserStore } from '../../stores/userStore';
import { runBackInterceptors } from '../../utils/backRegistry';
import { timed } from '@ultimate-tricki/game-core';

const back = async (): Promise<boolean> => {
  let r = false;
  await act(async () => { r = runBackInterceptors(); });
  return r;
};

const startMatch = async (matchId: string | null) => {
  await act(async () => {
    useNetworkStore.setState({ phase: 'playing', roomCode: 'ABC-123', mySide: 'X', activeMatchId: matchId });
    useGameStore.getState().startOnlineGame('A', 'B', timed(300));
    mockStarted();
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGameMounts = 0;
  mockLobbyProps = null;
  useGameStore.getState().resetGame();
  useNetworkStore.getState().reset();
  useUserStore.setState({ session: null, isGuest: true, guestName: 'G' });
});

describe('OnlineScreen Back', () => {
  it('leaves Back to the app on the menu', async () => {
    await render(<OnlineScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    expect(await back()).toBe(false);
  });

  it('from the lobby leaves the room and returns to the menu, without asking or going home', async () => {
    const nav = jest.fn();
    useNetworkStore.setState({ roomCode: 'ABC-123' });
    await render(<OnlineScreen onNavigate={nav} />);
    expect(await back()).toBe(true);
    expect(mockCleanup).toHaveBeenCalled();
    expect(mockReset).toHaveBeenCalled();
    expect(nav).not.toHaveBeenCalled();
  });

  it('the on-screen Leave room link behaves like Back', async () => {
    const nav = jest.fn();
    useNetworkStore.setState({ roomCode: 'ABC-123' });
    await render(<OnlineScreen onNavigate={nav} />);
    await act(async () => mockLobbyProps?.onLeave());
    expect(mockCleanup).toHaveBeenCalled();
    expect(nav).not.toHaveBeenCalled();
  });

  it('in a live match asks first; staying keeps the match, the connection and the game mounted', async () => {
    const nav = jest.fn();
    await render(<OnlineScreen onNavigate={nav} />);
    await startMatch('m1');
    expect(await back()).toBe(true);
    expect(screen.getByText('Leave this match?')).toBeTruthy();
    expect(screen.getByText(/counts as a loss/)).toBeTruthy();
    // Back with the dialog open closes it first.
    expect(await back()).toBe(true);
    expect(screen.queryByText('Leave this match?')).toBeNull();
    await back();
    await act(async () => { fireEvent.press(screen.getByText('Keep playing')); });
    expect(mockReset).not.toHaveBeenCalled();
    expect(mockCleanup).not.toHaveBeenCalled();
    expect(nav).not.toHaveBeenCalled();
    expect(mockGameMounts).toBe(1);
    expect(useNetworkStore.getState().roomCode).toBe('ABC-123');
    expect(useGameStore.getState().isActive).toBe(true);
  });

  it('says the truth when the match is not authoritative', async () => {
    await render(<OnlineScreen onNavigate={jest.fn()} />);
    await startMatch(null);
    await back();
    expect(screen.queryByText(/counts as a loss/)).toBeNull();
    expect(screen.getByText(/disconnect from your opponent/)).toBeTruthy();
  });

  it('leaving disconnects and goes home', async () => {
    const nav = jest.fn();
    await render(<OnlineScreen onNavigate={nav} />);
    await startMatch('m1');
    await back();
    await act(async () => { fireEvent.press(screen.getByText('Leave match')); });
    expect(mockCleanup).toHaveBeenCalled();
    expect(mockReset).toHaveBeenCalled();
    expect(nav).toHaveBeenCalledWith('home');
  });

  it('closes the confirmation and shows the result when the match ends under it; Back then goes home without asking', async () => {
    const nav = jest.fn();
    await render(<OnlineScreen onNavigate={nav} />);
    await startMatch('m1');
    await back();
    expect(screen.getByText('Leave this match?')).toBeTruthy();
    await act(async () => { useGameStore.getState().applyServerTermination('O', 'resignation'); });
    expect(screen.queryByText('Leave this match?')).toBeNull();
    expect(screen.getByText('RESULT')).toBeTruthy();
    expect(nav).not.toHaveBeenCalled();
    expect(await back()).toBe(true);
    expect(screen.queryByText('Leave this match?')).toBeNull();
    expect(nav).toHaveBeenCalledWith('home');
  });
});
