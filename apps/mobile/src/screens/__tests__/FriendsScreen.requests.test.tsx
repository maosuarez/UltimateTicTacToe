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
const mockApi = { getRequests: jest.fn(), getSentRequests: jest.fn(), sendRequest: jest.fn(), acceptRequest: jest.fn(), cancelRequest: jest.fn() };
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    friends: {
      getFriends: async () => [],
      getRequests: () => mockApi.getRequests(),
      getSentRequests: () => mockApi.getSentRequests(),
      sendRequest: (...a: unknown[]) => mockApi.sendRequest(...a),
      acceptRequest: (id: string) => mockApi.acceptRequest(id),
      cancelRequest: (id: string) => mockApi.cancelRequest(id),
    },
  },
  isSupabaseConfigured: () => true,
}));

import { FriendsScreen } from '../FriendsScreen';
import { useUserStore } from '../../stores/userStore';
import type { AuthSession } from '../../services/supabase.service';

const request = (id: string, username: string): unknown => ({ friendship: { id }, profile: { username, rating: 1000 } });
const open = async (): Promise<void> => {
  await render(<FriendsScreen onNavigate={jest.fn()} />);
  await act(async () => {});
};
const add = async (name: string): Promise<void> => {
  await act(async () => { fireEvent.changeText(screen.getByLabelText('Username to add'), name); });
  await act(async () => { fireEvent.press(screen.getByText('Add')); });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.getRequests.mockResolvedValue([]);
  mockApi.getSentRequests.mockResolvedValue([]);
  useUserStore.setState({ session: { userId: 'u1', email: 'a@b.c' } as unknown as AuthSession });
});

describe('FriendsScreen requests', () => {
  it('shows a request as pending once it is sent, and cancels it', async () => {
    await open();
    expect(screen.queryByText('Requests sent')).toBeNull();
    mockApi.getSentRequests.mockResolvedValue([request('s1', 'ada')]);
    await add('ada');
    expect(mockApi.sendRequest).toHaveBeenCalledWith('u1', 'ada');
    expect(screen.getByText('Requests sent')).toBeTruthy();
    expect(screen.getByText('Pending')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Cancel request to ada')); });
    expect(mockApi.cancelRequest).toHaveBeenCalledWith('s1');
  });

  it('accepts a player who already asked instead of sending another request', async () => {
    mockApi.getRequests.mockResolvedValue([request('r1', 'Ada')]);
    await open();
    await add('ada');
    expect(mockApi.acceptRequest).toHaveBeenCalledWith('r1');
    expect(mockApi.sendRequest).not.toHaveBeenCalled();
  });
});
