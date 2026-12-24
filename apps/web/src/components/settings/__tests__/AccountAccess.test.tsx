// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

const auth = vi.hoisted(() => ({ getLinkedProviders: vi.fn(), updatePassword: vi.fn() }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { auth } }));
const { useUserStore } = await import('@/stores/userStore');
const { AccountAccess } = await import('../AccountAccess');

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  auth.getLinkedProviders.mockResolvedValue(['google']);
  useUserStore.setState({ session: { userId: 'me' } as never });
});
afterEach(cleanup);

describe('AccountAccess', () => {
  it('shows what is connected and offers the rest', async () => {
    render(<AccountAccess userId="me" />);
    expect(await screen.findByText('Connected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Link GitHub' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Link Google' })).toBeNull();
  });

  it('changes the password, after refusing a short one', async () => {
    auth.updatePassword.mockResolvedValue(undefined);
    render(<AccountAccess userId="me" />);
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    const input = screen.getByLabelText('New password');
    fireEvent.change(input, { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Use at least 8 characters.');
    expect(auth.updatePassword).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'long-enough' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(auth.updatePassword).toHaveBeenCalledWith('long-enough');
  });
});
