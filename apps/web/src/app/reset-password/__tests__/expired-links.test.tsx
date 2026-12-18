import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

const auth = {
  authChecked: true,
  session: null as object | null,
  updatePassword: vi.fn(async () => {}),
  resetPasswordForEmail: vi.fn(async (_email: string) => {}),
  resendConfirmation: vi.fn(async (_email: string) => {}),
};
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => auth }));

import ConfirmedPage from '../../confirmed/page';
import ResetPasswordPage from '../page';

const EXPIRED_HASH = '#error=access_denied&error_code=otp_expired&error_description=expired';

beforeEach(() => { auth.session = null; window.location.hash = ''; });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe.each([
  ['reset-password', ResetPasswordPage, /reset link is invalid or expired/, 'Send a new link', 'resetPasswordForEmail'],
  ['confirmed', ConfirmedPage, /confirmation link is invalid or expired/, 'Resend confirmation email', 'resendConfirmation'],
] as const)('/%s', (_name, Page, title, button, action) => {
  function request(): void {
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' a@x.com ' } });
    fireEvent.click(screen.getByRole('button', { name: button }));
  }

  it('says the link expired and sends a new email', async () => {
    render(<Page />);
    expect(screen.getByText(title)).toBeInTheDocument();
    request();
    expect(await screen.findByRole('status')).toHaveTextContent('If that email needs it');
    expect(auth[action]).toHaveBeenCalledWith('a@x.com');
    expect(screen.queryByRole('button', { name: button })).not.toBeInTheDocument();
  });

  it('lets the user try again when the server is unreachable', async () => {
    auth[action].mockRejectedValueOnce({ message: 'x' });
    render(<Page />);
    request();
    expect(await screen.findByText(/Could not reach the server/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: button })).toBeEnabled();
  });

  it('reports an expired link even when an older session exists', () => {
    auth.session = {};
    window.location.hash = EXPIRED_HASH;
    render(<Page />);
    expect(screen.getByText(title)).toBeInTheDocument();
  });
});

describe('valid links', () => {
  beforeEach(() => { auth.session = {}; });

  it('/reset-password still sets a new password', async () => {
    const { container } = render(<ResetPasswordPage />);
    for (const input of container.querySelectorAll('input')) fireEvent.change(input, { target: { value: 'longenough' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('Password updated.')).toBeInTheDocument();
    expect(auth.updatePassword).toHaveBeenCalledWith('longenough');
  });

  it('/confirmed still confirms', () => {
    render(<ConfirmedPage />);
    expect(screen.getByText('Your email has been confirmed.')).toBeInTheDocument();
  });
});
