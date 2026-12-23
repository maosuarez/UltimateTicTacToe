import { AppState } from 'react-native';
import type { FriendOnlineStatus } from '../../types/friends.types';

const mockPublisher = { setStatus: jest.fn(), stop: jest.fn() };
const mockFriends = jest.fn();
const mockWatchers = new Map<string, (s: FriendOnlineStatus | null) => void>();
let mockChanged: () => void = () => undefined;
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    friends: {
      getFriends: () => mockFriends(),
      publishPresence: () => mockPublisher,
      watchPresence: (id: string, cb: (s: FriendOnlineStatus | null) => void) => { mockWatchers.set(id, cb); return () => mockWatchers.delete(id); },
      subscribeToChanges: (_: string, cb: () => void) => { mockChanged = cb; return jest.fn(); },
    },
  },
}));

import { usePresenceStore } from '../presence.store';

const friends = (...ids: string[]): unknown => ids.map((id) => ({ profile: { id } }));
const settle = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
let appChange: (s: string) => void;
let stop: () => void;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => { appChange = cb; return { remove: jest.fn() }; }) as never);
});
afterEach(() => stop());

it('shares my presence and follows friends as they come and go', async () => {
  mockFriends.mockResolvedValue(friends('ana', 'beto'));
  stop = usePresenceStore.getState().follow('me');
  await settle();
  expect(mockPublisher.setStatus).toHaveBeenCalledWith('online');
  mockWatchers.get('ana')?.('online');
  expect(usePresenceStore.getState().presence).toEqual({ ana: 'online' });

  const { changes } = usePresenceStore.getState();
  mockFriends.mockResolvedValue(friends('beto', 'caro'));
  mockChanged();
  await settle();
  expect([...mockWatchers.keys()]).toEqual(['beto', 'caro']);
  expect(usePresenceStore.getState()).toMatchObject({ presence: {}, changes: changes + 1 });

  stop();
  expect(mockWatchers.size).toBe(0);
  expect(mockPublisher.stop).toHaveBeenCalled();
});

it('is away as soon as the app goes to the background', async () => {
  mockFriends.mockResolvedValue(friends('ana'));
  stop = usePresenceStore.getState().follow('me');
  await settle();
  AppState.currentState = 'background';
  appChange('background');
  expect(mockPublisher.setStatus).toHaveBeenLastCalledWith('away');
  AppState.currentState = 'active';
  appChange('active');
  expect(mockPublisher.setStatus).toHaveBeenLastCalledWith('online');
});

it('shares nothing without friends', async () => {
  mockFriends.mockResolvedValue([]);
  stop = usePresenceStore.getState().follow('me');
  await settle();
  expect(mockPublisher.setStatus).not.toHaveBeenCalled();
});
