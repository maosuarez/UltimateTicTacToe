import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@/services/i18n';

const signOut = vi.fn().mockResolvedValue(undefined);
let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname, useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => ({ session: null, isGuest: true, signOut }) }));
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => ({ profile: null }) }));
vi.mock('@/hooks/useFriends', () => ({ useFriends: () => ({ friends: [], loading: false }) }));
vi.mock('@/hooks/useAchievements', () => ({ useAchievements: () => ({ unlocked: 0, total: 0, loading: false }) }));
vi.mock('@/hooks/useReplays', () => ({ useReplays: () => ({ replays: [], loading: false }) }));

import { useGameStore } from '@/stores/gameStore';
import { Sidebar } from '../Sidebar';

beforeEach(() => { pathname = '/'; signOut.mockClear(); });
afterEach(cleanup);

const openDrawer = (): HTMLElement => {
  const opener = screen.getByRole('button', { name: 'More' });
  opener.focus();
  fireEvent.click(opener);
  return screen.getByRole('dialog', { name: 'Menu' });
};
const accountHrefs = (root: HTMLElement): (string | null)[] =>
  within(root).getAllByRole('link').map((a) => a.getAttribute('href')).filter((h) => h !== '/' && h !== '/create' && h !== '/join');

describe('sidebar', () => {
  it('lists My Profile and History first in the Account section', () => {
    render(<Sidebar />);
    expect(accountHrefs(screen.getByRole('navigation', { name: 'Menu' })).slice(0, 6))
      .toEqual(['/profile', '/history', '/achievements', '/ranking', '/friends', '/replays']);
  });

  it('keeps Settings and Sign out when collapsed', () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByTitle('Collapse sidebar'));
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(screen.getByText('Sign out?')).toBeInTheDocument();
  });
});

describe('phone tab bar', () => {
  const tabs = (): HTMLElement => screen.getByRole('navigation', { name: 'Main sections' });

  it('has Play, Ranking and More, and marks the current one', () => {
    pathname = '/ranking';
    render(<Sidebar />);
    expect(within(tabs()).getByRole('link', { name: 'Play' })).toHaveAttribute('href', '/');
    expect(within(tabs()).getByRole('link', { name: 'Ranking' })).toHaveAttribute('aria-current', 'page');
    expect(within(tabs()).getByRole('button', { name: 'More' })).toBeInTheDocument();
  });

  it('Play goes back to the match in progress', () => {
    pathname = '/friends';
    useGameStore.setState({ isActive: true, gameWinner: null });
    render(<Sidebar />);
    expect(within(tabs()).getByRole('link', { name: 'Play' })).toHaveAttribute('href', '/play');
    useGameStore.setState({ isActive: false });
  });
});

describe('phone menu', () => {
  it('offers every item of the sidebar, Settings and Sign out', () => {
    render(<Sidebar />);
    const sidebar = within(screen.getByRole('navigation', { name: 'Menu' })).getAllByRole('link').map((a) => a.getAttribute('href'));
    const drawer = openDrawer();
    expect(within(drawer).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([...new Set(sidebar)]);
    expect(sidebar).toContain('/settings');
    fireEvent.click(within(drawer).getByRole('button', { name: 'Sign Out' }));
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
    expect(screen.getByText('Sign out?')).toBeInTheDocument();
  });

  it('keeps the focus inside and gives it back when Escape closes it', () => {
    render(<Sidebar />);
    const drawer = openDrawer();
    const first = within(drawer).getByRole('button', { name: 'Close menu' });
    const last = within(drawer).getByRole('button', { name: 'Sign Out' });
    expect(first).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus();
  });

  it('closes on a tap outside, not on a tap inside', () => {
    render(<Sidebar />);
    fireEvent.click(openDrawer());
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('nav-drawer-backdrop'));
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
  });

  it('closes when the page changes', () => {
    const { rerender } = render(<Sidebar />);
    openDrawer();
    pathname = '/friends';
    rerender(<Sidebar />);
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
  });
});
