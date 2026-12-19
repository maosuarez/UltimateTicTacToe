// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

vi.mock('@/services/supabase.service', () => ({ supabaseService: { profile: { checkUsernameAvailable: vi.fn() } } }));
vi.mock('@/components/auth/OAuthButtons', () => ({ OAuthButtons: () => <div data-testid="oauth" /> }));

const { ViewLogin } = await import('../LoginPage');

const props = () => ({
  navigate: vi.fn(), blueColor: '#00f', onSignIn: vi.fn(async () => {}), onSignUp: vi.fn(async () => true),
  onGuest: vi.fn(async () => {}), onForgotPassword: vi.fn(async () => {}),
});

afterEach(cleanup);

describe('ViewLogin opened by a guest', () => {
  it('offers Cancel and Escape, and no Guest tab', () => {
    const onCancel = vi.fn();
    render(<ViewLogin {...props()} onCancel={onCancel} />);

    expect(screen.queryByRole('button', { name: 'Guest' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('signs in through the form', async () => {
    const p = props();
    render(<ViewLogin {...p} onCancel={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText('player@example.com or player'), { target: { value: 'a@x.com' } });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'secret12' } });
    fireEvent.submit(screen.getByPlaceholderText('••••••••').closest('form') as HTMLFormElement);

    await vi.waitFor(() => expect(p.onSignIn).toHaveBeenCalledWith('a@x.com', 'secret12', true));
    expect(p.onGuest).not.toHaveBeenCalled();
  });

  it('keeps the Guest tab and no Cancel when nobody is signed in', () => {
    render(<ViewLogin {...props()} />);

    expect(screen.getByRole('button', { name: 'Guest' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });
});
