// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const room = (id: string, timeControl: string, exactTime: string | null) =>
  ({ id, code: id, hostName: id, hostElo: 0, timeControl, exactTime, status: 'waiting', createdAt: new Date().toISOString(), isPublic: true });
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

import { ViewJoin } from '../JoinPage';

it('lists the exact time of custom rooms and the class of the others', async () => {
  render(<ViewJoin navigate={vi.fn()} blueColor="#00f" redColor="#f00" />);
  expect(await screen.findByText('7+4')).toBeInTheDocument();
  expect(screen.getByText('Blitz 5+3')).toBeInTheDocument();
  expect(screen.getByText('No limit')).toBeInTheDocument();
});
