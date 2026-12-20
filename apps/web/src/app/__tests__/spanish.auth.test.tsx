// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { setAppLanguage } from '@/services/i18n';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: push }), usePathname: () => '/' }));
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock('@/services/supabase.service', () => ({
  isSupabaseConfigured: () => true,
  supabaseService: { profile: { checkUsernameAvailable: vi.fn().mockResolvedValue(true) }, auth: {} },
}));
let auth = { authChecked: true, session: null as null | { userId: string }, resendConfirmation: vi.fn(), updatePassword: vi.fn(), resetPasswordForEmail: vi.fn() };
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => auth }));
vi.mock('@/hooks/useAuthLinkError', () => ({ useAuthLinkError: () => false }));
vi.mock('@/hooks/useOAuth', () => ({ useOAuth: () => ({ pending: null, error: null, signIn: vi.fn(), link: vi.fn(), complete: vi.fn(), clearError: vi.fn() }) }));

import { ViewLogin } from '@/components/auth/ViewLogin';
import ConfirmedPage from '../confirmed/page';
import ResetPasswordPage from '../reset-password/page';

beforeEach(async () => {
  await setAppLanguage('es');
  auth = { authChecked: true, session: null, resendConfirmation: vi.fn(), updatePassword: vi.fn(), resetPasswordForEmail: vi.fn() };
});
afterEach(async () => {
  cleanup();
  await setAppLanguage('en');
});

const loginProps = () => ({ onSignIn: vi.fn().mockRejectedValue({ code: 'invalid_credentials', message: 'Invalid login credentials' }), onSignUp: vi.fn(), onGuest: vi.fn(), onForgotPassword: vi.fn() });

describe('login in Spanish', () => {
  it('shows the form without English text', () => {
    render(<ViewLogin {...loginProps()} />);
    expect(screen.getByRole('tablist', { name: 'Acceso' })).toBeInTheDocument();
    expect(screen.getByLabelText('Correo o nombre de usuario')).toHaveAttribute('placeholder', 'jugador@ejemplo.com o jugador');
    expect(screen.getByRole('button', { name: /Iniciar Sesión/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '¿La olvidaste?' })).toBeInTheDocument();
    expect(screen.queryByText(/Sign In|Forgot|Password/)).toBeNull();
  });

  it('validates in Spanish and translates a service error, which follows a language switch', async () => {
    const props = loginProps();
    render(<ViewLogin {...props} />);
    fireEvent.change(screen.getByLabelText('Correo o nombre de usuario'), { target: { value: 'ana' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /Iniciar Sesión/ }));
    expect(await screen.findByText('La contraseña debe tener al menos 6 caracteres')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Iniciar Sesión/ }));
    expect(await screen.findByText('Correo, usuario o contraseña incorrectos.')).toBeInTheDocument();

    await act(async () => { await setAppLanguage('en'); });
    expect(screen.getByText('Incorrect email, username or password.')).toBeInTheDocument();
    expect(screen.queryByText('Invalid login credentials')).toBeNull();
  });

  it('guest tab and registration hints', () => {
    render(<ViewLogin {...loginProps()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Invitado' }));
    expect(screen.getByText('Modo invitado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continuar como invitado/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Crear Cuenta' }));
    expect(screen.getByPlaceholderText('@jugador')).toBeInTheDocument();
  });
});

describe('confirmation and password reset in Spanish', () => {
  it('confirms the email', () => {
    auth.session = { userId: 'u' };
    render(<ConfirmedPage />);
    expect(screen.getByText('Tu correo ha sido confirmado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
  });

  it('asks for a new password and reports a mismatch', async () => {
    auth.session = { userId: 'u' };
    render(<ResetPasswordPage />);
    expect(screen.getByText('Establece una contraseña nueva')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'abcdefgh' } });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'abcdefgX' } });
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));
    await waitFor(() => expect(screen.getByText('Las contraseñas no coinciden')).toBeInTheDocument());
  });
});
