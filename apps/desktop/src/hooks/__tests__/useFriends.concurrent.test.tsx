// @vitest-environment jsdom
// Regression: the nav badge (AppSidebar) and FriendsPage both mount useFriends().
// supabase-js returns the already-joined channel for a repeated topic and throws
// when listeners are added to it, which blanked the whole window.
import '@testing-library/jest-dom/vitest';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

interface FakeChannel { topic: string; joined: boolean }
const channels: FakeChannel[] = [];

// Mirrors RealtimeClient: channel() reuses a topic, on() throws once joined,
// and removeChannel() only drops the channel after an async unsubscribe.
function makeChannel(topic: string) {
  const state: FakeChannel = { topic, joined: false };
  const api = {
    state,
    on: () => {
      if (state.joined) throw new Error(`cannot add \`postgres_changes\` callbacks for realtime:${topic} after \`subscribe()\`.`);
      return api;
    },
    subscribe: () => { state.joined = true; return api; },
  };
  return api;
}
const live = new Map<string, ReturnType<typeof makeChannel>>();

vi.mock('@supabase/supabase-js', () => {
  const rows = { data: [], error: null, count: 0 };
  const query: Record<string, unknown> = new Proxy({}, {
    get: (_t, prop) => (prop === 'then'
      ? (resolve: (v: typeof rows) => void) => resolve(rows)
      : () => query),
  });
  return {
    createClient: () => ({
      from: () => query,
      rpc: () => query,
      channel: (topic: string) => {
        const existing = live.get(topic);
        if (existing) return existing;
        const created = makeChannel(topic);
        live.set(topic, created);
        channels.push(created.state);
        return created;
      },
      removeChannel: async (ch: ReturnType<typeof makeChannel>) => {
        await Promise.resolve();
        live.delete(ch.state.topic);
      },
    }),
  };
});

vi.mock('@/stores/userStore', () => ({
  useUserStore: (selector: (s: { session: { userId: string } }) => unknown) => selector({ session: { userId: 'u1' } }),
}));

const { useFriends } = await import('../useFriends');
const { useFriendsStore } = await import('@/stores/friends.store');

function NavBadge() {
  const { friends } = useFriends();
  return <span>nav:{friends.length}</span>;
}

function FriendsView() {
  const { requests } = useFriends();
  return <span>friends-view:{requests.length}</span>;
}

function Shell() {
  const [screen, setScreen] = useState<'home' | 'friends'>('home');
  return (
    <>
      <NavBadge />
      <button onClick={() => setScreen(screen === 'home' ? 'friends' : 'home')}>toggle</button>
      {screen === 'friends' && <FriendsView />}
    </>
  );
}

afterEach(() => cleanup());

describe('useFriends concurrent consumers', () => {
  it('opens the Friends view alongside the nav badge without crashing', async () => {
    render(<StrictMode><Shell /></StrictMode>);

    for (let i = 0; i < 3; i += 1) {
      await act(async () => { fireEvent.click(screen.getByText('toggle')); });
      await act(async () => { fireEvent.click(screen.getByText('toggle')); });
    }
    await act(async () => { fireEvent.click(screen.getByText('toggle')); });

    expect(screen.getByText(/friends-view:/)).toBeInTheDocument();
    expect(screen.getByText(/nav:/)).toBeInTheDocument();
    expect(useFriendsStore.getState().subscribersCount).toBe(2);
    expect(channels.filter((c) => live.has(c.topic))).toHaveLength(1);
  });

  it('closes the shared channel once every consumer unmounts', async () => {
    const { unmount } = render(<StrictMode><Shell /></StrictMode>);
    await act(async () => { fireEvent.click(screen.getByText('toggle')); });

    await act(async () => { unmount(); });

    expect(useFriendsStore.getState().subscribersCount).toBe(0);
    expect(live.size).toBe(0);
  });
});
