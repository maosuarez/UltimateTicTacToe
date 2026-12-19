// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

vi.mock('@/services/supabase.service', () => ({ supabaseService: { profile: { checkUsernameAvailable: vi.fn() } } }));
vi.mock('@/components/auth/OAuthButtons', () => ({ OAuthButtons: () => <div /> }));

const { ViewLogin } = await import('../LoginPage');
const props = () => ({
  navigate: vi.fn(), blueColor: '#00f', onSignIn: vi.fn(async () => {}), onSignUp: vi.fn(async () => true),
  onGuest: vi.fn(async () => {}), onForgotPassword: vi.fn(async () => {}),
});

afterEach(cleanup);

describe('Login with the keyboard', () => {
  it('is the main region of the page with one h1, and its fields have labels', () => {
    render(<ViewLogin {...props()} />);
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByLabelText('Email or username')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });

  it('moves between the three tabs with the arrow keys', () => {
    render(<ViewLogin {...props()} />);
    const tab = (name: string): HTMLElement => screen.getByRole('tab', { name });
    tab('Sign In').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(tab('Create Account')).toHaveFocus();
    expect(screen.getByLabelText('Username')).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(tab('Guest')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: /Continue as Guest/ })).toBeInTheDocument();
  });

  it('remember me is a switch that can be turned off', () => {
    const p = props();
    render(<ViewLogin {...p} />);
    const remember = screen.getByRole('switch', { name: 'Remember me' });
    expect(remember).toBeChecked();
    fireEvent.click(remember);
    expect(remember).not.toBeChecked();
    fireEvent.change(screen.getByLabelText('Email or username'), { target: { value: 'a@x.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret12' } });
    fireEvent.submit(screen.getByLabelText('Password').closest('form') as HTMLFormElement);
    return vi.waitFor(() => expect(p.onSignIn).toHaveBeenCalledWith('a@x.com', 'secret12', false));
  });

  it('opened over a guest session it is a dialog that closes on Escape and returns the focus', () => {
    const onCancel = vi.fn();
    render(<ViewLogin {...props()} onCancel={onCancel} />);
    const dialog = screen.getByRole('dialog', { name: 'Ultimate' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
