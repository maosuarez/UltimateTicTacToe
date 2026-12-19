// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

vi.mock('@/services/supabase.service', () => ({ supabaseService: { auth: {}, profile: {}, stats: {} } }));
vi.mock('@/services/native/deepLink.service', () => ({ cancelOAuthCallbackWait: vi.fn() }));
vi.mock('@/hooks/useAdmin', () => ({ useAdmin: () => ({ isAdmin: false }) }));
vi.mock('@/components/auth/OAuthButtons', () => ({ OAuthButtons: () => null }));

const { useUserStore } = await import('@/stores/userStore');
const { useNetworkStore } = await import('@/stores/network.store');
const { ViewSettings } = await import('../SettingsPage');

const guest = { userId: 'g', email: 'g@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: true };

beforeEach(() => {
  useUserStore.setState({ session: guest, isGuest: true, guestName: 'Guest_ABC123', loginOpen: false });
  useNetworkStore.setState({ roomCode: null });
  render(<ViewSettings navigate={vi.fn()} blueColor="#00f" />);
  fireEvent.click(screen.getByText('Account'));
});
afterEach(cleanup);

describe('Settings > Account as a guest', () => {
  it('Sign In opens the login page and keeps the guest', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(useUserStore.getState()).toMatchObject({ loginOpen: true, isGuest: true, guestName: 'Guest_ABC123' });
  });

  it('Sign In is blocked while an online room is open', () => {
    cleanup();
    useNetworkStore.setState({ roomCode: 'ABC123' });
    render(<ViewSettings navigate={vi.fn()} blueColor="#00f" />);
    fireEvent.click(screen.getByText('Account'));

    expect(screen.getByRole('button', { name: 'Sign In' })).toBeDisabled();
  });
});
