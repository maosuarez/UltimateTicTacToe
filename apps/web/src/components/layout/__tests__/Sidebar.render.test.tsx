import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import i18n, { setAppLanguage } from '@/services/i18n';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/hooks/useAuthSession', () => ({
  useAuthSession: () => ({ session: null, isGuest: true, guestName: 'Guest', signOut: vi.fn() }),
}));
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => ({ profile: null }) }));
vi.mock('@/hooks/useFriends', () => ({ useFriends: () => ({ friends: [], loading: false }) }));
vi.mock('@/hooks/useAchievements', () => ({ useAchievements: () => ({ unlocked: 0, total: 0, loading: false }) }));
vi.mock('@/hooks/useReplays', () => ({ useReplays: () => ({ replays: [], loading: false }) }));
vi.mock('@/stores/gameStore', () => ({
  useGameStore: (selector: (s: { isActive: boolean; gameWinner: null }) => unknown) =>
    selector({ isActive: false, gameWinner: null }),
}));
vi.mock('@/stores/network.store', () => ({
  useNetworkStore: (selector: (s: { roomCode: null; phase: string }) => unknown) =>
    selector({ roomCode: null, phase: 'idle' }),
}));

import { Sidebar } from '../Sidebar';

afterEach(async () => {
  cleanup();
  await setAppLanguage('en');
});

describe('Sidebar — navigation label localization', () => {
  it('renders English labels by default', () => {
    render(<Sidebar />);

    expect(screen.getByRole('link', { name: /^Home$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Create Game$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Join Game$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Achievements$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Global Ranking$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Friends$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Saved Replays$/ })).toBeInTheDocument();
  });

  it('renders Spanish labels once the language switches', async () => {
    await setAppLanguage('es');
    render(<Sidebar />);

    expect(screen.getByRole('link', { name: /^Inicio$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Crear Partida$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Unirse a Partida$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Logros$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Ranking Global$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Amigos$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Repeticiones Guardadas$/ })).toBeInTheDocument();

    expect(i18n.language).toBe('es');
  });
});
