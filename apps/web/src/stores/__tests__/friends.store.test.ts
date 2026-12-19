import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let emit: (id: string, event: 'INSERT' | 'UPDATE' | 'DELETE') => void = () => {};
const getFriends = vi.fn(async () => []);
const getRequests = vi.fn(async () => []);
const closeChannel = vi.fn();
const subscribeToChanges = vi.fn((_userId: string, cb: typeof emit) => { emit = cb; return closeChannel; });
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    friends: {
      getFriends: () => getFriends(),
      getRequests: () => getRequests(),
      subscribeToChanges: (userId: string, cb: typeof emit) => subscribeToChanges(userId, cb),
      publishPresence: () => ({ setStatus: () => {}, stop: () => {} }),
      watchPresence: () => () => {},
    },
  },
}));

const { useFriendsStore } = await import('../friends.store');

const friendship = (id: string) => ({ id, requesterId: 'u1', addresseeId: 'u2', status: 'pending' as const, createdAt: '', updatedAt: '' });

const releases: Array<() => void> = [];
const subscribe = (userId: string): (() => void) => {
  const release = useFriendsStore.getState().subscribe(userId);
  releases.push(release);
  return release;
};

beforeEach(() => {
  vi.clearAllMocks();
  useFriendsStore.setState({ friends: [], requests: [] });
});

afterEach(() => {
  releases.splice(0).forEach((release) => release());
});

describe('useFriendsStore.subscribe', () => {
  it('refetches friends and requests on an insert or update', () => {
    subscribe('u1');

    emit('f1', 'INSERT');

    expect(getFriends).toHaveBeenCalledTimes(1);
    expect(getRequests).toHaveBeenCalledTimes(1);
  });

  it('ignores deletions of friendships it does not hold', () => {
    subscribe('u1');

    emit('someone-elses', 'DELETE');

    expect(getFriends).not.toHaveBeenCalled();
  });

  it('refetches when one of its own requests is deleted', () => {
    useFriendsStore.setState({
      requests: [{ friendship: friendship('f9'), profile: {} as never, mutualCount: 0 }],
    });
    subscribe('u1');

    emit('f9', 'DELETE');

    expect(getRequests).toHaveBeenCalledTimes(1);
  });
});

describe('useFriendsStore.subscribe reference counting', () => {
  it('shares one channel between concurrent consumers', () => {
    subscribe('u1');
    subscribe('u1');

    expect(subscribeToChanges).toHaveBeenCalledTimes(1);
    expect(useFriendsStore.getState().subscribersCount).toBe(2);
  });

  it('keeps the channel open until the last consumer releases it', () => {
    const first = subscribe('u1');
    const second = subscribe('u1');

    first();
    expect(closeChannel).not.toHaveBeenCalled();
    expect(useFriendsStore.getState().subscribersCount).toBe(1);

    second();
    expect(closeChannel).toHaveBeenCalledTimes(1);
    expect(useFriendsStore.getState().subscribersCount).toBe(0);
  });

  it('ignores a repeated release from the same consumer', () => {
    const first = subscribe('u1');
    subscribe('u1');

    first();
    first();

    expect(closeChannel).not.toHaveBeenCalled();
    expect(useFriendsStore.getState().subscribersCount).toBe(1);
  });

  it('reopens the channel after every consumer left', () => {
    subscribe('u1')();
    subscribe('u1');

    expect(subscribeToChanges).toHaveBeenCalledTimes(2);
  });

  it('switches the channel when the user changes', () => {
    const stale = subscribe('u1');
    subscribe('u2');

    expect(closeChannel).toHaveBeenCalledTimes(1);
    expect(subscribeToChanges).toHaveBeenLastCalledWith('u2', expect.any(Function));

    stale();
    expect(closeChannel).toHaveBeenCalledTimes(1);
    expect(useFriendsStore.getState().subscribersCount).toBe(1);
  });
});
