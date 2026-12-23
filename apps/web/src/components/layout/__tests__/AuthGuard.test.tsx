import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname, useRouter: () => ({ push: vi.fn() }) }));
let auth = { authChecked: true, session: null, isGuest: false };
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => auth }));
vi.mock('@/hooks/useActiveMatchGuard', () => ({ useResumeActiveMatch: () => ({ resuming: false }) }));
vi.mock('@/components/auth/ViewLogin', () => ({ ViewLogin: () => <div>login form</div> }));
vi.mock('../Sidebar', () => ({ Sidebar: () => <nav /> }));

import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import { LOCAL_MATCH_KEY } from '@/services/local-match.service';
import { useGameStore } from '@/stores/gameStore';
import { AuthGuard } from '../AuthGuard';

afterEach(cleanup);

describe('AuthGuard without a session', () => {
  it.each(['/auth/callback', '/reset-password', '/confirmed', '/privacy', '/delete-account'])('renders %s without login form or sidebar', (route) => {
    pathname = route;
    render(<AuthGuard>page</AuthGuard>);
    expect(screen.getByText('page')).toBeInTheDocument();
    expect(screen.queryByText('login form')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('renders an unknown address (the 404 page) without login form or sidebar', () => {
    pathname = '/does-not-exist';
    render(<AuthGuard>page</AuthGuard>);
    expect(screen.getByText('page')).toBeInTheDocument();
    expect(screen.queryByText('login form')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it.each(['/', '/friends'])('shows the login form on %s', (route) => {
    pathname = route;
    render(<AuthGuard>page</AuthGuard>);
    expect(screen.getByText('login form')).toBeInTheDocument();
    expect(screen.queryByText('page')).not.toBeInTheDocument();
  });
});

it('restores the unfinished local match before any page renders', () => {
  const store = useGameStore.getState;
  store().startLocalGame('Ana', 'Luis', TIME_PRESETS.blitz);
  store().makeMove(0, 1);
  const raw = localStorage.getItem(LOCAL_MATCH_KEY) ?? '';
  store().resetGame();
  localStorage.setItem(LOCAL_MATCH_KEY, raw);

  const seen: boolean[] = [];
  function Page(): null {
    seen.push(store().isActive);
    return null;
  }
  auth = { authChecked: false, session: null, isGuest: true };
  const { rerender } = render(<AuthGuard><Page /></AuthGuard>);
  expect(seen).toEqual([]);
  auth = { ...auth, authChecked: true };
  rerender(<AuthGuard><Page /></AuthGuard>);
  expect(seen).toEqual([true]);
});
