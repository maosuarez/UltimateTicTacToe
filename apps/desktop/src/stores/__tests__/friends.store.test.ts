import { beforeEach, describe, expect, it, vi } from 'vitest';

let emit: (id: string, event: 'INSERT' | 'UPDATE' | 'DELETE') => void = () => {};
const getFriends = vi.fn(async () => []);
const getRequests = vi.fn(async () => []);
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    friends: {
      getFriends: () => getFriends(),
      getRequests: () => getRequests(),
      subscribeToChanges: (_userId: string, cb: typeof emit) => { emit = cb; return () => {}; },
    },
  },
}));

const { useFriendsStore } = await import('../friends.store');

const friendship = (id: string) => ({ id, requesterId: 'u1', addresseeId: 'u2', status: 'pending' as const, createdAt: '', updatedAt: '' });

beforeEach(() => {
  vi.clearAllMocks();
  useFriendsStore.setState({ friends: [], requests: [] });
});

describe('useFriendsStore.subscribe', () => {
  it('refetches friends and requests on an insert or update', () => {
    useFriendsStore.getState().subscribe('u1');

    emit('f1', 'INSERT');

    expect(getFriends).toHaveBeenCalledTimes(1);
    expect(getRequests).toHaveBeenCalledTimes(1);
  });

  it('ignores deletions of friendships it does not hold', () => {
    useFriendsStore.getState().subscribe('u1');

    emit('someone-elses', 'DELETE');

    expect(getFriends).not.toHaveBeenCalled();
  });

  it('refetches when one of its own requests is deleted', () => {
    useFriendsStore.setState({
      requests: [{ friendship: friendship('f9'), profile: {} as never, mutualCount: 0 }],
    });
    useFriendsStore.getState().subscribe('u1');

    emit('f9', 'DELETE');

    expect(getRequests).toHaveBeenCalledTimes(1);
  });
});
