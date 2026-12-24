import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { setAppLanguage } from '@/services/i18n';
import type { FriendOnlineStatus, FriendWithStatus } from '@/types/friends.types';
import { NavFriends } from '@/components/layout/NavFriends';
import { FriendRow } from '../FriendRow';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const friend = (name: string, onlineStatus: FriendOnlineStatus | null): FriendWithStatus =>
  ({ friendship: { id: name }, profile: { id: name, username: name }, onlineStatus }) as FriendWithStatus;

afterEach(async () => { cleanup(); await setAppLanguage('en'); });

it.each([
  ['en', ['Online', 'Away', 'Offline', 'Status unavailable']],
  ['es', ['En línea', 'Ausente', 'Desconectado', 'Estado no disponible']],
] as const)('translates the status in %s', async (language, texts) => {
  await setAppLanguage(language);
  (['online', 'away', 'offline', null] as const).forEach((status, i) => {
    render(<FriendRow friend={friend('ana', status)} />);
    expect(screen.getByText(texts[i])).toBeInTheDocument();
    cleanup();
  });
});

it('opens the profile, where the friendship is managed', () => {
  render(<FriendRow friend={friend('ana', 'online')} />);
  expect(screen.getByRole('link', { name: /ana/ })).toHaveAttribute('href', '/profile/ana');
  expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
});

it('shows connected friends first in the sidebar', () => {
  render(<NavFriends loading={false} friends={[friend('a', null), friend('b', 'offline'), friend('c', 'away'), friend('d', 'online')]} />);
  expect(screen.getByText('d')).toBeInTheDocument();
  expect(screen.queryByText('a')).not.toBeInTheDocument();
  expect(screen.getByText('Online')).toBeInTheDocument();
});
