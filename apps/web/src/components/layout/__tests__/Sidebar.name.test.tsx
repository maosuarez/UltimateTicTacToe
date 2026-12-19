import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@/services/i18n';

const session = { userId: 'u1', email: 'jane.doe@x.com', isAnonymous: false };
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => ({ session, isGuest: false, signOut: vi.fn() }) }));
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => ({ profile: null }) }));
vi.mock('@/hooks/useFriends', () => ({ useFriends: () => ({ friends: [], loading: false }) }));
vi.mock('@/hooks/useAchievements', () => ({ useAchievements: () => ({ unlocked: 0, total: 0, loading: false }) }));
vi.mock('@/hooks/useReplays', () => ({ useReplays: () => ({ replays: [], loading: false }) }));
vi.mock('@/stores/gameStore', () => ({
  useGameStore: (selector: (s: { isActive: boolean; gameWinner: null }) => unknown) => selector({ isActive: false, gameWinner: null }),
}));
vi.mock('@/stores/network.store', () => ({
  useNetworkStore: (selector: (s: { roomCode: null; phase: string }) => unknown) => selector({ roomCode: null, phase: 'idle' }),
}));

import { useUserStore } from '@/stores/userStore';
import { Sidebar } from '../Sidebar';

afterEach(cleanup);

describe('Sidebar — signed-in name', () => {
  it('shows a neutral placeholder, never the email prefix, until the profile loads', () => {
    useUserStore.setState({ username: null, usernameFailed: false, loadUsername: vi.fn(async () => {}) });
    render(<Sidebar />);
    expect(screen.getByText('Player')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/jane\.?doe/i);
  });

  it('shows the username once loaded', () => {
    useUserStore.setState({ username: 'nova', loadUsername: vi.fn(async () => {}) });
    render(<Sidebar />);
    expect(screen.getAllByText('nova').length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/jane\.?doe/i);
  });
});
