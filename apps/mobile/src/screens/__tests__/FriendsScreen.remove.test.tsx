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
const mockRemove = jest.fn();
const mockNavigate = jest.fn();
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    challenges: {},
    friends: {
      getFriends: async () => [{ friendship: { id: 'f1' }, profile: { id: 'n1', avatarUrl: null, username: 'nova', displayName: 'Nova Star', rating: 1200 } }],
      getRequests: async () => [],
      getSentRequests: async () => [],
      removeFriend: (id: string) => mockRemove(id),
    },
    stats: {
      getRankingEntry: async () => ({ rank: 7, profile: { rating: 1210 } }),
      getHeadToHead: async () => ({ won: 5, drawn: 1, lost: 2 }),
    },
  },
  isSupabaseConfigured: () => true,
}));

import { FriendsScreen } from '../FriendsScreen';
import en from '../../locales/en.json';
import { useChallengeStore } from '../../stores/challenge.store';
import { usePresenceStore } from '../../stores/presence.store';
import { useUserStore } from '../../stores/userStore';
import type { AuthSession } from '../../services/supabase.service';

const press = async (text: string): Promise<void> => { await act(async () => { fireEvent.press(screen.getByText(text)); }); };
const openFriend = async (): Promise<void> => {
  await render(<FriendsScreen onNavigate={mockNavigate} />);
  await act(async () => {});
  await act(async () => { fireEvent.press(screen.getByLabelText(/^Nova Star, /)); });
};
const open = async (): Promise<void> => {
  await openFriend();
  await press('Remove from my friends');
};

beforeEach(() => {
  jest.clearAllMocks();
  mockRemove.mockResolvedValue(undefined);
  usePresenceStore.setState({ presence: {} });
  useChallengeStore.getState().withdraw();
  useUserStore.setState({ session: { userId: 'u1', email: 'a@b.c' } as unknown as AuthSession });
});

describe('FriendsScreen Remove', () => {
  it('names the friend; cancelling removes nobody', async () => {
    await open();
    expect(screen.getByText('Remove Nova Star?')).toBeTruthy();
    await press('Cancel');
    expect(screen.queryByText('Remove Nova Star?')).toBeNull();
    expect(mockRemove).not.toHaveBeenCalled();
  });

  it('confirming removes the friendship and closes', async () => {
    await open();
    await act(async () => { fireEvent.press(screen.getByText('Remove')); });
    expect(mockRemove).toHaveBeenCalledWith('f1');
    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Remove Nova Star?')).toBeNull();
    expect(screen.getByText('Friend removed')).toBeTruthy();
  });

  it('stays open with the error when removing fails', async () => {
    mockRemove.mockRejectedValueOnce(new Error('Could not reach the server'));
    await open();
    await act(async () => { fireEvent.press(screen.getByText('Remove')); });
    expect(screen.getByText('Remove Nova Star?')).toBeTruthy();
    expect(screen.getByText(en.errors.generic)).toBeTruthy();
    expect(screen.queryByText('Could not reach the server')).toBeNull();
  });
});

describe('A friend', () => {
  it('shows the record between both, and no challenge while they are not online', async () => {
    usePresenceStore.setState({ presence: { n1: 'away' } });
    await openFriend();
    for (const text of ['You won: 5', 'Draws: 1', 'Nova Star won: 2']) expect(screen.getByLabelText(text)).toBeTruthy();
    expect(screen.getByText(/ELO 1210 · #7/)).toBeTruthy();
    expect(screen.queryByText('Challenge Nova Star')).toBeNull();
    expect(screen.getByText(en.challenge.onlyOnline)).toBeTruthy();
  });

  it('is challenged with the chosen time when online', async () => {
    usePresenceStore.setState({ presence: { n1: 'online' } });
    await openFriend();
    await act(async () => { fireEvent.press(screen.getByLabelText(/^Long/)); });
    await press('Challenge Nova Star');
    expect(useChallengeStore.getState().outgoing).toMatchObject({ friend: { id: 'n1', name: 'Nova Star' }, baseSeconds: 600, phase: 'opening' });
    expect(mockNavigate).toHaveBeenCalledWith('online');
  });
});
