// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { OAuthErrorCode, OAuthProvider } from '@/types/user.types';
import '@/services/i18n';

const oauth = {
  pending: null as OAuthProvider | null,
  error: null as OAuthErrorCode | null,
  signIn: vi.fn(async (_p: OAuthProvider) => {}),
  link: vi.fn(async (_p: OAuthProvider) => {}),
  cancel: vi.fn(),
};
vi.mock('@/hooks/useOAuth', () => ({ useOAuth: () => oauth }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { profile: { checkUsernameAvailable: vi.fn() } } }));

const { ViewLogin } = await import('../LoginPage');

const props = () => ({
  navigate: vi.fn(), blueColor: '#00f', onSignIn: vi.fn(async () => {}), onSignUp: vi.fn(async () => true),
  onGuest: vi.fn(async () => {}), onForgotPassword: vi.fn(async () => {}),
});

beforeEach(() => {
  vi.clearAllMocks();
  oauth.pending = null;
  oauth.error = null;
});
afterEach(cleanup);

describe('LoginPage with the real OAuth buttons', () => {
  it('shows both providers next to the form and starts sign-in', () => {
    render(<ViewLogin {...props()} />);

    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/ }));
    fireEvent.click(screen.getByRole('button', { name: /Continue with GitHub/ }));

    expect(oauth.signIn).toHaveBeenNthCalledWith(1, 'google');
    expect(oauth.signIn).toHaveBeenNthCalledWith(2, 'github');
    expect(screen.getByPlaceholderText('player@example.com or player')).toBeInTheDocument();
  });

  it('keeps the form usable and shows the error after a cancelled flow', () => {
    oauth.error = 'cancelled';
    render(<ViewLogin {...props()} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Sign-in was cancelled.');
    expect(screen.getByRole('button', { name: /Continue with Google/ })).toBeEnabled();
    expect(screen.getByPlaceholderText('••••••••')).toBeEnabled();
  });

  it('disables the providers while the browser flow is pending', () => {
    oauth.pending = 'google';
    render(<ViewLogin {...props()} />);

    expect(screen.getByRole('button', { name: /Continue with GitHub/ })).toBeDisabled();
  });
});
