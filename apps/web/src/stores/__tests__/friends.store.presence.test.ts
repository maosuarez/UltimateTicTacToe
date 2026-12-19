import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendEntry, FriendOnlineStatus } from '@/types/friends.types';

type OnStatus = (status: FriendOnlineStatus | null) => void;
const watchers = new Map<string, OnStatus>();
const publisher = { setStatus: vi.fn(), stop: vi.fn() };
const publishPresence = vi.hoisted(() => vi.fn());
const watchPresence = vi.hoisted(() => vi.fn());
const getFriends = vi.hoisted(() => vi.fn());
const removeFriend = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { friends: { publishPresence, watchPresence, getFriends, removeFriend, subscribeToChanges: () => () => {} } },
}));

import { MAX_WATCHED_FRIENDS } from '@/utils/presence';
import { AWAY_AFTER_MS } from '../friend-presence';
import { useFriendsStore } from '../friends.store';

const store = useFriendsStore.getState;
const friend = (id: string): FriendEntry => ({ friendship: { id: `f-${id}` }, profile: { id, username: id } }) as FriendEntry;
const releases: Array<() => void> = [];
const subscribe = (userId = 'me'): void => { releases.push(store().subscribe(userId)); };

function setHidden(hidden: boolean): void {
  Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.clearAllMocks();
  watchers.clear();
  publishPresence.mockReturnValue(publisher);
  watchPresence.mockImplementation((id: string, cb: OnStatus) => { watchers.set(id, cb); return () => watchers.delete(id); });
  useFriendsStore.setState({ friends: [friend('ana'), friend('beto')], presence: {}, visibleFriendIds: [] });
});
afterEach(() => {
  releases.splice(0).forEach((release) => release());
  setHidden(false);
  vi.useRealTimers();
});

describe('friend presence', () => {
  it('shares one channel per friend between consumers, until the last one leaves', () => {
    subscribe();
    subscribe();
    expect(publishPresence).toHaveBeenCalledTimes(1);
    expect(watchPresence.mock.calls.map(([id]) => id)).toEqual(['ana', 'beto']);
    releases[0]();
    expect(watchers.size).toBe(2);
    releases[1]();
    expect(watchers.size).toBe(0);
    expect(publisher.stop).toHaveBeenCalledTimes(1);
  });

  it('keeps the known status, and forgets it when it is not known', () => {
    subscribe();
    watchers.get('ana')?.('online');
    expect(store().presence).toEqual({ ana: 'online' });
    watchers.get('ana')?.(null);
    expect(store().presence).toEqual({});
  });

  it('follows friends that are added and removed', async () => {
    subscribe();
    watchers.get('ana')?.('online');
    useFriendsStore.setState({ friends: [friend('ana'), friend('beto'), friend('caro')] });
    expect([...watchers.keys()]).toEqual(['ana', 'beto', 'caro']);
    expect(watchPresence).toHaveBeenCalledTimes(3);

    getFriends.mockResolvedValue([friend('beto'), friend('caro')]);
    await store().removeFriend('f-ana', 'me');
    expect(removeFriend).toHaveBeenCalledWith('f-ana');
    expect([...watchers.keys()]).toEqual(['beto', 'caro']);
    expect(store().presence).toEqual({});
  });

  it('stops publishing without friends', () => {
    subscribe();
    useFriendsStore.setState({ friends: [] });
    expect(publisher.stop).toHaveBeenCalledTimes(1);
  });

  it('clears everything on sign-out and starts over for another user', () => {
    subscribe();
    watchers.get('ana')?.('online');
    releases[0]();
    expect(store().presence).toEqual({});
    subscribe('other');
    expect(store().friends).toEqual([]);
    expect(watchers.size).toBe(0);
  });

  it('watches the friends on screen first when there are too many', () => {
    const many = Array.from({ length: MAX_WATCHED_FRIENDS + 5 }, (_, i) => friend(`p${i}`));
    subscribe();
    useFriendsStore.setState({ friends: many });
    const last = `p${MAX_WATCHED_FRIENDS + 4}`;
    expect(watchers.has(last)).toBe(false);
    store().setVisibleFriends([last]);
    expect(watchers.has(last)).toBe(true);
    expect(watchers.size).toBe(MAX_WATCHED_FRIENDS);
  });

  it('is away after the page has been hidden for 5 minutes, and online on return', () => {
    vi.useFakeTimers();
    subscribe();
    publisher.setStatus.mockClear();
    setHidden(true);
    vi.advanceTimersByTime(AWAY_AFTER_MS - 1);
    expect(publisher.setStatus).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(publisher.setStatus).toHaveBeenLastCalledWith('away');
    setHidden(false);
    expect(publisher.setStatus).toHaveBeenLastCalledWith('online');
    setHidden(true);
    setHidden(false);
    vi.advanceTimersByTime(AWAY_AFTER_MS);
    expect(publisher.setStatus).toHaveBeenLastCalledWith('online');
  });
});
