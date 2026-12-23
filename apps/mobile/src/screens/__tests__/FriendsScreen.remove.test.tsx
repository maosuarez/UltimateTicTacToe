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
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    friends: {
      getFriends: async () => [{ friendship: { id: 'f1' }, profile: { username: 'nova', displayName: 'Nova Star', rating: 1200 } }],
      getRequests: async () => [],
      getSentRequests: async () => [],
      removeFriend: (id: string) => mockRemove(id),
    },
  },
  isSupabaseConfigured: () => true,
}));

import { FriendsScreen } from '../FriendsScreen';
import en from '../../locales/en.json';
import { useUserStore } from '../../stores/userStore';
import type { AuthSession } from '../../services/supabase.service';

const press = async (text: string): Promise<void> => { await act(async () => { fireEvent.press(screen.getByText(text)); }); };
const open = async (): Promise<void> => {
  await render(<FriendsScreen onNavigate={jest.fn()} />);
  await act(async () => {});
  await act(async () => { fireEvent.press(screen.getByLabelText('Remove nova')); });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockRemove.mockResolvedValue(undefined);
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
    await act(async () => { fireEvent.press(screen.getAllByText('Remove')[1]); });
    expect(mockRemove).toHaveBeenCalledWith('f1');
    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Remove Nova Star?')).toBeNull();
    expect(screen.getByText('Friend removed')).toBeTruthy();
  });

  it('stays open with the error when removing fails', async () => {
    mockRemove.mockRejectedValueOnce(new Error('Could not reach the server'));
    await open();
    await act(async () => { fireEvent.press(screen.getAllByText('Remove')[1]); });
    expect(screen.getByText('Remove Nova Star?')).toBeTruthy();
    expect(screen.getByText(en.errors.generic)).toBeTruthy();
    expect(screen.queryByText('Could not reach the server')).toBeNull();
  });
});
