// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/services/i18n';

const replace = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: replace }) }));
const completeOAuthCallback = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  isSupabaseConfigured: () => true,
  supabaseService: { auth: { completeOAuthCallback } },
}));

const { useUserStore } = await import('@/stores/userStore');
const { default: AuthCallbackPage } = await import('../page');

const guest = { userId: 'g1', email: '', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: true, emailConfirmed: false };
const account = { ...guest, userId: 'u1', email: 'a@example.com', isAnonymous: false };

function visit(search: string): void {
  window.history.replaceState(null, '', `/auth/callback${search}`);
}

beforeEach(() => {
  vi.clearAllMocks();
  useUserStore.setState({ session: null, isGuest: false, oauthPending: null, oauthError: null });
});
afterEach(cleanup);

describe('/auth/callback', () => {
  it('exchanges the code and goes home on success', async () => {
    completeOAuthCallback.mockResolvedValue(account);
    visit('?code=abc');
    render(<AuthCallbackPage />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(completeOAuthCallback).toHaveBeenCalledWith(expect.stringContaining('code=abc'));
    expect(useUserStore.getState().session).toEqual(account);
    expect(window.location.search).toBe('');
  });

  it('exchanges the code only once under StrictMode', async () => {
    completeOAuthCallback.mockResolvedValue(account);
    visit('?code=abc');
    render(<StrictMode><AuthCallbackPage /></StrictMode>);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(completeOAuthCallback).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['access_denied', '?error=access_denied&error_description=denied', 'Sign-in was cancelled.'],
    ['invalid or replayed code', '?code=used', 'The sign-in link is invalid or expired. Try again.'],
    ['already linked', '#error=server_error&error_code=identity_already_exists&error_description=x', 'That account is already linked to another user.'],
  ])('shows a recoverable error and no session for %s', async (_name, search, message) => {
    const errorCode = _name === 'access_denied' ? 'access_denied' : _name === 'already linked' ? 'identity_already_exists' : 'bad_code_verifier';
    completeOAuthCallback.mockRejectedValue({ code: errorCode, message: 'x' });
    visit(search);
    render(<AuthCallbackPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(replace).not.toHaveBeenCalled();
    expect(useUserStore.getState().session).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(replace).toHaveBeenCalledWith('/');
  });

  it('keeps the guest session when linking fails', async () => {
    useUserStore.setState({ session: guest, isGuest: true });
    completeOAuthCallback.mockRejectedValue({ code: 'identity_already_exists', message: 'x' });
    visit('#error=server_error&error_code=identity_already_exists');
    render(<AuthCallbackPage />);

    await screen.findByRole('alert');
    expect(useUserStore.getState().session).toEqual(guest);
    expect(useUserStore.getState().isGuest).toBe(true);
  });
});
