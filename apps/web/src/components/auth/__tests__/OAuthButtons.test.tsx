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
  complete: vi.fn(),
  clearError: vi.fn(),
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
  it('signs in with each provider', () => {
    render(<OAuthButtons />);
    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/ }));
    fireEvent.click(screen.getByRole('button', { name: /Continue with GitHub/ }));

    expect(state.signIn).toHaveBeenNthCalledWith(1, 'google');
    expect(state.signIn).toHaveBeenNthCalledWith(2, 'github');
    expect(state.link).not.toHaveBeenCalled();
  });

  it('link mode links the provider instead of signing in', () => {
    render(<OAuthButtons mode="link" />);
    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);

    expect(state.link).toHaveBeenNthCalledWith(1, 'google');
    expect(state.link).toHaveBeenNthCalledWith(2, 'github');
    expect(state.signIn).not.toHaveBeenCalled();
  });

  it('disables both buttons while redirecting', () => {
    state.pending = 'github';
    render(<OAuthButtons />);
    screen.getAllByRole('button').forEach((b) => expect(b).toBeDisabled());
  });

  it('shows a recoverable error with the buttons enabled', () => {
    state.error = 'already_linked';
    render(<OAuthButtons mode="link" />);

    expect(screen.getByRole('alert')).toHaveTextContent('That account is already linked to another user.');
    screen.getAllByRole('button').forEach((b) => expect(b).toBeEnabled());
  });
});
