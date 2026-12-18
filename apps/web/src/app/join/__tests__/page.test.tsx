import '@testing-library/jest-dom/vitest';
import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@/services/i18n';

const room = (id: string, timeControl: string, exactTime: string | null) =>
  ({ id, code: id, hostName: id, hostElo: 0, timeControl, exactTime, status: 'waiting', createdAt: new Date().toISOString(), isPublic: true });
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useOnlineGame', () => ({ useOnlineGame: () => ({ joinRoom: vi.fn() }) }));
vi.mock('@/hooks/usePlayerName', () => ({ usePlayerName: () => 'Mao' }));
vi.mock('@/hooks/useActiveMatchGuard', () => ({
  useActiveMatchGuard: () => ({ isBlocked: false, closeBlockedModal: vi.fn() }), resumeIfActiveMatchExists: vi.fn(),
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    rooms: {
      listWaiting: async () => [room('a', 'custom', '7+4'), room('b', 'blitz', null), room('c', 'none', null)],
      subscribeToWaiting: () => () => {},
    },
  },
}));

import JoinPage from '../page';

it('lists the exact time of custom rooms and the class of the others', async () => {
  render(<JoinPage />);
  expect(await screen.findByText('7+4')).toBeInTheDocument();
  expect(screen.getByText('Blitz 5+3')).toBeInTheDocument();
  expect(screen.getByText('No limit')).toBeInTheDocument();
});
