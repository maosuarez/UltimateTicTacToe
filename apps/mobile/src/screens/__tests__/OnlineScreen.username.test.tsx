import { render, act, screen, fireEvent } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  const TextInput = (p: Record<string, unknown>) => createElement('TextInput', p);
  return new Proxy(actual, {
    get: (target, key) => (key === 'Text' ? Text : key === 'TextInput' ? TextInput : target[key as keyof typeof target]),
  });
});

type MenuProps = { onCreate: (p: boolean, time: unknown, r: boolean) => void; onJoin: (c: string) => void };
let mockMenu: MenuProps | null = null;
jest.mock('../../components/online/OnlineMenu', () => ({ OnlineMenu: (p: MenuProps) => { mockMenu = p; return null; } }));
jest.mock('../../components/online/RoomLobby', () => ({ RoomLobby: () => null }));
jest.mock('../../components/online/OnlineGameView', () => ({ OnlineGameView: () => null }));
jest.mock('../../components/online/OnlineResultView', () => ({ OnlineResultView: () => null }));

const mockGetProfile = jest.fn();
const mockGuestSignIn = jest.fn();
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { auth: { signInAnonymously: () => mockGuestSignIn() }, matches: { getActiveMatch: async () => null }, profile: { getProfile: (id: string) => mockGetProfile(id) } },
  isSupabaseConfigured: () => true,
}));
const mockCreateRoom = jest.fn(() => 'ABC-123');
const mockJoinRoom = jest.fn();
jest.mock('../../hooks/useOnlineGame', () => ({
  useOnlineGame: () => ({ createRoom: mockCreateRoom, joinRoom: mockJoinRoom, cleanupRoom: jest.fn(), reset: jest.fn() }),
}));
jest.mock('../../hooks/useOnlineResultSave', () => ({ useOnlineResultSave: () => 'idle' }));
jest.mock('../../hooks/useOnlineRatingResult', () => ({ useOnlineRatingResult: () => null }));

import { OnlineScreen } from '../OnlineScreen';
import { useUserStore } from '../../stores/userStore';

const account = { userId: 'u1', email: 'jane.doe@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, emailConfirmed: true, isAnonymous: false };

beforeEach(() => {
  jest.clearAllMocks();
  mockMenu = null;
  useUserStore.setState({ session: account, isGuest: false, guestName: null });
});

describe('OnlineScreen name', () => {
  it('plays with the profile username, not the email prefix, and sends it in create and join', async () => {
    mockGetProfile.mockResolvedValue({ username: 'nova', rating: 1300 });
    await render(<OnlineScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    await act(async () => mockMenu?.onCreate(true, 1, false));
    expect(mockCreateRoom).toHaveBeenCalledWith('nova', true, 1300, 1, false);
    await act(async () => mockMenu?.onJoin('ABC-123'));
    expect(mockJoinRoom).toHaveBeenCalledWith('ABC-123', 'nova');
    expect(JSON.stringify(mockCreateRoom.mock.calls)).not.toContain('jane');
  });

  it('shows a placeholder, with no menu, while the profile loads', async () => {
    mockGetProfile.mockReturnValue(new Promise(() => {}));
    await render(<OnlineScreen onNavigate={jest.fn()} />);
    expect(screen.getByText('Loading your username…')).toBeTruthy();
    expect(mockMenu).toBeNull();
  });

  it('offers a retry when the read fails and never falls back to the email', async () => {
    mockGetProfile.mockRejectedValueOnce(new Error('offline'));
    await render(<OnlineScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    expect(screen.getByText('Could not load your username. Online games need it.')).toBeTruthy();
    expect(mockMenu).toBeNull();

    mockGetProfile.mockResolvedValueOnce({ username: 'nova', rating: 1000 });
    await act(async () => fireEvent.press(screen.getByText('Retry')));
    await act(async () => mockMenu?.onJoin('ABC-123'));
    expect(mockJoinRoom).toHaveBeenCalledWith('ABC-123', 'nova');
  });

  it('signs a guest in to play online, and keeps the guest name', async () => {
    mockGuestSignIn.mockResolvedValue({ ...account, userId: 'g1', isAnonymous: true });
    useUserStore.setState({ session: null, isGuest: true, guestName: 'Guest_42' });
    await render(<OnlineScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    await act(async () => mockMenu?.onJoin('ABC-123'));
    expect(mockJoinRoom).toHaveBeenCalledWith('ABC-123', 'Guest_42');
    expect(useUserStore.getState().session?.userId).toBe('g1');
    expect(mockGetProfile).not.toHaveBeenCalled();
  });

  it('tells a guest that the sign-in failed, and tries again', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockGuestSignIn.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ...account, userId: 'g1', isAnonymous: true });
    useUserStore.setState({ session: null, isGuest: true, guestName: 'Guest_42' });
    await render(<OnlineScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    expect(screen.getByText('Could not connect to play online as a guest. Check your connection and try again.')).toBeTruthy();
    expect(mockMenu).toBeNull();
    await act(async () => fireEvent.press(screen.getByText('Retry')));
    expect(mockMenu).not.toBeNull();
  });
});
