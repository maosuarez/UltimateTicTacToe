import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const Modal = (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null);
  const stand: Record<string, unknown> = { Text: host('Text'), ScrollView: host('View'), KeyboardAvoidingView: host('View'), TextInput: host('TextInput'), Modal };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
const mockDelete = jest.fn();
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { auth: { deleteAccount: () => mockDelete(), signOut: jest.fn(), getCurrentSession: async () => null, onAuthStateChange: () => () => {}, getLinkedProviders: async () => [] }, matches: { getUserMatches: async () => [] }, stats: { getRankingEntry: async () => ({ profile: { id: 'u1', username: 'nova', avatarUrl: null, rating: 1000 }, stats: {}, rank: 1 }) }, achievements: { getAll: async () => [] } },
  isSupabaseConfigured: () => true,
  isPasswordResetAvailable: () => true,
}));
jest.mock('../../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));

import { ProfileScreen } from '../ProfileScreen';
import { useUserStore } from '../../stores/userStore';
import type { AuthSession } from '../../services/supabase.service';

const session = { userId: 'u1', email: 'a@b.c' } as unknown as AuthSession;
const press = async (text: string): Promise<void> => { await act(async () => { fireEvent.press(screen.getByText(text)); }); };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  useUserStore.setState({ session, isGuest: false, guestName: null, authChecked: true });
});

describe('Profile: delete account', () => {
  it('deletes only after the confirmation, and ends the session', async () => {
    mockDelete.mockResolvedValue(undefined);
    await render(<ProfileScreen onNavigate={jest.fn()} />);
    await press('Delete account');
    expect(mockDelete).not.toHaveBeenCalled();
    await press('Delete for good');
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(useUserStore.getState().session).toBeNull();
  });

  it('keeps the session and says why when a match is in progress', async () => {
    mockDelete.mockRejectedValue({ code: 'AM001', message: 'active_match' });
    await render(<ProfileScreen onNavigate={jest.fn()} />);
    await press('Delete account');
    await press('Delete for good');
    expect(screen.getByText('You have a match in progress. Finish it and try again.')).toBeTruthy();
    expect(useUserStore.getState().session).toBe(session);
  });

  it('is not offered to a guest', async () => {
    useUserStore.setState({ session: null, isGuest: true, guestName: 'G' });
    await render(<ProfileScreen onNavigate={jest.fn()} />);
    expect(screen.queryByText('Delete account')).toBeNull();
  });
});
