// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@/services/i18n';

const auth = { signOut: vi.fn(async () => {}) };
vi.mock('@/services/supabase.service', () => ({ supabaseService: { auth, profile: {}, stats: {} } }));
vi.mock('@/services/native/deepLink.service', () => ({ cancelOAuthCallbackWait: vi.fn() }));
vi.mock('@/hooks/useAdmin', () => ({ useAdmin: () => ({ isAdmin: false }) }));

const { useUserStore } = await import('@/stores/userStore');
const { SignOutDialog } = await import('../SignOutDialog');
const { NavFooter } = await import('@/components/navigation/NavFooter');
const { ViewSettings } = await import('@/pages/SettingsPage');

const accountSession = { userId: 'acc', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false };

beforeEach(() => {
  vi.clearAllMocks();
  useUserStore.setState({ session: accountSession, isGuest: false, signOutDialogOpen: false, profile: null });
});
afterEach(cleanup);

function openFromSidebar(): void {
  render(<><NavFooter initial="A" name="ann" subtitle="1200" expanded onSettings={vi.fn()} /><SignOutDialog /></>);
  fireEvent.click(screen.getByTitle('Sign Out'));
}

function openFromSettings(): void {
  render(<><ViewSettings navigate={vi.fn()} blueColor="#00f" /><SignOutDialog /></>);
  fireEvent.click(screen.getByText('Account'));
  fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
}

describe.each([['sidebar', openFromSidebar], ['Settings', openFromSettings]])('sign-out from the %s', (_name, open) => {
  it('asks first and cancelling keeps the session', () => {
    open();

    expect(screen.getByRole('dialog', { name: 'Sign Out?' })).toBeInTheDocument();
    expect(auth.signOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(useUserStore.getState().session?.userId).toBe('acc');
  });

  it('confirming ends the session', async () => {
    open();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign Out' }));

    await vi.waitFor(() => expect(useUserStore.getState().session).toBeNull());
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
