import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => ({ authChecked: true, session: null, isGuest: false }) }));
vi.mock('@/hooks/useActiveMatchGuard', () => ({ useResumeActiveMatch: () => ({ resuming: false }) }));
vi.mock('@/components/auth/ViewLogin', () => ({ ViewLogin: () => <div>login form</div> }));
vi.mock('../Sidebar', () => ({ Sidebar: () => <nav /> }));

import { AuthGuard } from '../AuthGuard';

afterEach(cleanup);

describe('AuthGuard without a session', () => {
  it.each(['/auth/callback', '/reset-password', '/confirmed'])('renders %s without login form or sidebar', (route) => {
    pathname = route;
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
