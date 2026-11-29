// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { OAuthErrorCode, OAuthProvider } from '@/types/user.types';
import '@/services/i18n';

const state = {
  pending: null as OAuthProvider | null,
  error: null as OAuthErrorCode | null,
  signIn: vi.fn(async (_p: OAuthProvider) => {}),
  link: vi.fn(async (_p: OAuthProvider) => {}),
  cancel: vi.fn(),
};
vi.mock('@/hooks/useOAuth', () => ({ useOAuth: () => state }));

const { OAuthButtons } = await import('../OAuthButtons');

beforeEach(() => {
  vi.clearAllMocks();
  state.pending = null;
  state.error = null;
});
afterEach(cleanup);

describe('OAuthButtons', () => {
  it('renders both providers and starts sign-in', () => {
    render(<OAuthButtons />);

    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/ }));
    fireEvent.click(screen.getByRole('button', { name: /Continue with GitHub/ }));

    expect(state.signIn).toHaveBeenNthCalledWith(1, 'google');
    expect(state.signIn).toHaveBeenNthCalledWith(2, 'github');
  });

  it('disables the providers and offers cancel while the browser round-trip runs', () => {
    state.pending = 'github';
    render(<OAuthButtons />);

    expect(screen.getByRole('button', { name: /Google/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(state.cancel).toHaveBeenCalled();
  });

  it('shows a recoverable error', () => {
    state.error = 'cancelled';
    render(<OAuthButtons />);

    expect(screen.getByRole('alert')).toHaveTextContent('Sign-in was cancelled.');
    expect(screen.getByRole('button', { name: /Google/ })).toBeEnabled();
  });

  it('link mode calls linkIdentity', () => {
    render(<OAuthButtons mode="link" />);

    fireEvent.click(screen.getByRole('button', { name: /Link Google/ }));
    expect(state.link).toHaveBeenCalledWith('google');
  });
});
