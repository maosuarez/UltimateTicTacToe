import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { combineSessions } from '@/utils/presence';
import { publishPresence, watchPresence } from '../friend-presence';

function fakeClient() {
  const channel = {
    sync: () => {}, state: {} as Record<string, unknown[]>, report: (_s: string) => {},
    on: vi.fn((_t: string, _f: unknown, cb: () => void) => { channel.sync = cb; return channel; }),
    subscribe: vi.fn((cb: (s: string) => void) => { channel.report = cb; return channel; }),
    presenceState: () => channel.state,
    track: vi.fn(async () => {}),
  };
  let finishRemoval = (): void => {};
  const client = {
    realtime: { setAuth: vi.fn(async () => {}) },
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(() => new Promise<void>((resolve) => { finishRemoval = resolve; })),
  };
  return { channel, client: client as unknown as SupabaseClient, mocks: client, finishRemoval: () => finishRemoval() };
}
const flush = async (): Promise<void> => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

it.each([
  [[], 'offline'], [['away'], 'away'], [['away', 'online'], 'online'], [['unknown'], 'offline'],
])('combines the sessions %j as %s', (sessions, expected) => {
  expect(combineSessions(sessions)).toBe(expected);
});

describe('publishPresence', () => {
  it('joins the private channel with a key per session and tracks again after a reconnection', async () => {
    const { client, mocks, channel } = fakeClient();
    const publisher = publishPresence(client, 'u1');
    await flush();
    expect(mocks.realtime.setAuth).toHaveBeenCalled();
    expect(mocks.channel).toHaveBeenCalledWith('presence:user:u1', { config: { private: true, presence: { key: expect.stringMatching(/.+/) } } });
    publisher.setStatus('away');
    expect(channel.track).not.toHaveBeenCalled();
    channel.report('SUBSCRIBED');
    channel.report('CHANNEL_ERROR');
    channel.report('SUBSCRIBED');
    expect(channel.track.mock.calls).toEqual([[{ status: 'away' }], [{ status: 'away' }]]);
  });
});

describe('watchPresence', () => {
  it('reports the combined status, and null when access is denied', async () => {
    const { client, channel } = fakeClient();
    const onStatus = vi.fn();
    watchPresence(client, 'u2', onStatus);
    await flush();
    channel.state = { s1: [{ status: 'away' }], s2: [{ status: 'online' }] };
    channel.sync();
    expect(onStatus).toHaveBeenLastCalledWith('online');
    channel.report('CHANNEL_ERROR');
    expect(onStatus).toHaveBeenLastCalledWith(null);
  });

  it('waits until the same channel is left before joining it again', async () => {
    const { client, mocks, finishRemoval } = fakeClient();
    const leave = watchPresence(client, 'u3', vi.fn());
    await flush();
    leave();
    watchPresence(client, 'u3', vi.fn());
    await flush();
    expect(mocks.channel).toHaveBeenCalledTimes(1);
    finishRemoval();
    await flush();
    expect(mocks.channel).toHaveBeenCalledTimes(2);
  });

  it('never joins when it is stopped right away', async () => {
    const { client, mocks } = fakeClient();
    watchPresence(client, 'u4', vi.fn())();
    await flush();
    expect(mocks.channel).not.toHaveBeenCalled();
  });
});
