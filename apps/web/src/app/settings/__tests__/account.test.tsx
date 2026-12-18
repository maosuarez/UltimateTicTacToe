import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { useUserStore } from '@/stores/userStore';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => ({ profile: null }) }));

import SettingsPage from '../page';

const base = { userId: 'u1', accessToken: 'at', refreshToken: 'rt', expiresAt: 1 };

function renderAccount(session: { email: string; isAnonymous: boolean; emailConfirmed: boolean }): void {
  useUserStore.setState({ username: 'Guest_ABC123' });
  useUserStore.setState({ session: { ...base, ...session }, isGuest: session.isAnonymous });
  render(<SettingsPage />);
  fireEvent.click(screen.getByText('Account'));
}

afterEach(cleanup);

describe('SettingsPage — Account', () => {
  it('shows the guest view with account linking for a restored guest', () => {
    renderAccount({ email: '', isAnonymous: true, emailConfirmed: false });
    expect(screen.getByText('Playing as Guest_ABC123')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /google/i })).toBeInTheDocument();
    expect(screen.queryByText(/verified/)).not.toBeInTheDocument();
  });

  it('only calls the email verified once it is confirmed', () => {
    renderAccount({ email: 'a@x.com', isAnonymous: false, emailConfirmed: false });
    expect(screen.getByText('a@x.com · not verified')).toBeInTheDocument();
    cleanup();
    renderAccount({ email: 'a@x.com', isAnonymous: false, emailConfirmed: true });
    expect(screen.getByText('a@x.com · verified')).toBeInTheDocument();
  });
});
