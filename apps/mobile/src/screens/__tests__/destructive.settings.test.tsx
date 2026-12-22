import { render, act, screen, fireEvent } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  const TextInput = (p: Record<string, unknown>) => createElement('TextInput', p);
  // Modal and ScrollView pull in the native renderer, which this environment cannot load.
  const Modal = (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null);
  const ScrollView = (p: Record<string, unknown>) => createElement('View', p);
  const KeyboardAvoidingView = (p: Record<string, unknown>) => createElement('View', p);
  const stand: Record<string, unknown> = { Text, TextInput, Modal, ScrollView, KeyboardAvoidingView };
  return new Proxy(actual, {
    get: (target, key) => (typeof key === 'string' && key in stand ? stand[key] : target[key as keyof typeof target]),
  });
});

let mockCurrent: unknown = null;
const mockSignOut = jest.fn(() => Promise.resolve());
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { auth: { signOut: () => mockSignOut(), getCurrentSession: async () => mockCurrent, onAuthStateChange: () => () => {} }, matches: { getUserMatches: async () => [] }, profile: { getProfile: async () => ({ username: 'nova', rating: 1000 }) } },
  isSupabaseConfigured: () => true,
  isPasswordResetAvailable: () => true,
}));
jest.mock('../../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));

import { SettingsScreen } from '../SettingsScreen';
import { AccountScreen } from '../AccountScreen';
import { storageService } from '../../services/storage.service';
import { useUserStore } from '../../stores/userStore';
import { useNetworkStore } from '../../stores/network.store';
import { useGameStore } from '../../stores/gameStore';
import { wsService } from '../../services/transport/ws.service';
import { timed } from '@ultimate-tricki/game-core';
import type { AuthSession } from '../../services/supabase.service';

const record = (id: string) => ({ id, playerXName: 'A', playerOName: 'B', result: 'x' as const, totalMoves: 9, playedAt: '2026-01-01T00:00:00Z' });
const press = async (text: string): Promise<void> => { await act(async () => { fireEvent.press(screen.getByText(text)); }); };
const account = { userId: 'u1', email: 'a@b.c' } as unknown as AuthSession;

beforeEach(async () => {
  jest.clearAllMocks();
  mockCurrent = null;
  await storageService.clearMatchHistory();
  useUserStore.setState({ session: null, isGuest: true, guestName: 'G', authChecked: true });
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
});

describe('Settings: clear local match history', () => {
  it('names how many matches are lost, keeps cloud ones, and clears on confirm', async () => {
    await storageService.appendMatchHistory(record('1'));
    await storageService.appendMatchHistory(record('2'));
    await render(<SettingsScreen onBack={jest.fn()} />);
    await act(async () => {});
    await press('Clear local match history');
    expect(screen.getByText('This deletes the 2 matches saved on this device. Matches saved to your account are kept.')).toBeTruthy();
    expect(await storageService.getMatchHistory()).toHaveLength(2);
    await press('Clear history');
    expect(await storageService.getMatchHistory()).toHaveLength(0);
    expect(screen.queryByText('Clear local match history?')).toBeNull();
    expect(screen.getByText('No local match history')).toBeTruthy();
  });

  it('cancelling keeps the history', async () => {
    await storageService.appendMatchHistory(record('1'));
    await render(<SettingsScreen onBack={jest.fn()} />);
    await act(async () => {});
    await press('Clear local match history');
    expect(screen.getByText(/the 1 match saved/)).toBeTruthy();
    await press('Cancel');
    expect(screen.queryByText('Clear local match history?')).toBeNull();
    expect(await storageService.getMatchHistory()).toHaveLength(1);
  });

  it('does not ask when there is nothing to clear', async () => {
    await render(<SettingsScreen onBack={jest.fn()} />);
    await act(async () => {});
    await press('No local match history');
    expect(screen.queryByText('Clear local match history?')).toBeNull();
  });
});

describe('Sign out', () => {
  it('Settings: asks first; cancelling keeps the session', async () => {
    useUserStore.setState({ session: account, isGuest: false });
    await render(<SettingsScreen onBack={jest.fn()} />);
    await press('Sign out');
    expect(screen.getByText('Sign out?')).toBeTruthy();
    expect(screen.getByText(/Matches saved to your account and on this device are kept/)).toBeTruthy();
    await press('Cancel');
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(useUserStore.getState().session).toBe(account);
  });

  it('Settings: confirming signs out', async () => {
    useUserStore.setState({ session: account, isGuest: false });
    await render(<SettingsScreen onBack={jest.fn()} />);
    await press('Sign out');
    await act(async () => { fireEvent.press(screen.getAllByText('Sign out')[1]); });
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(useUserStore.getState().session).toBeNull();
  });

  it('Account: same question; cancel keeps, confirm signs out', async () => {
    mockCurrent = account;
    useUserStore.setState({ session: account, isGuest: false });
    await render(<AccountScreen onBack={jest.fn()} onNavigate={jest.fn()} />);
    await act(async () => {});
    await press('Sign out');
    expect(screen.getByText('Sign out?')).toBeTruthy();
    await press('Cancel');
    expect(mockSignOut).not.toHaveBeenCalled();
    await press('Sign out');
    await act(async () => { fireEvent.press(screen.getAllByText('Sign out')[1]); });
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('a guest is told only what is true: the name goes, device matches stay', async () => {
    await render(<SettingsScreen onBack={jest.fn()} />);
    await press('Sign out');
    expect(screen.getByText('Your guest session ends and the guest name is discarded. Matches saved on this device stay.')).toBeTruthy();
  });

  it('tears down a live online match before signing out', async () => {
    useUserStore.setState({ session: account, isGuest: false });
    useNetworkStore.setState({ phase: 'playing', roomCode: 'ABC-123' });
    useGameStore.getState().startOnlineGame('A', 'B', timed(300));
    await render(<SettingsScreen onBack={jest.fn()} />);
    await press('Sign out');
    await act(async () => { fireEvent.press(screen.getAllByText('Sign out')[1]); });
    expect(wsService.disconnect).toHaveBeenCalled();
    expect(useNetworkStore.getState().roomCode).toBeNull();
    expect(useGameStore.getState().isActive).toBe(false);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
