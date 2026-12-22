import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const deleteAccount = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { auth: { deleteAccount: () => deleteAccount(), getCurrentSession: async () => null, onAuthStateChange: () => {} } },
  isSupabaseConfigured: () => false,
}));

import '@/services/i18n';
import { useUserStore } from '@/stores/userStore';
import type { AuthSession } from '@/services/supabase.service';
import DeleteAccountPage from '../delete-account/page';
import PrivacyPage from '../privacy/page';

const session: AuthSession = { userId: 'u1', email: 'a@example.com', accessToken: 'at', refreshToken: 'rt', expiresAt: 1, isAnonymous: false, emailConfirmed: true };
const click = async (name: string): Promise<void> => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  useUserStore.setState({ session, isGuest: false, authChecked: true });
});
afterEach(cleanup);

describe('/delete-account', () => {
  it('explains the deletion to a signed-out visitor without offering the button', () => {
    useUserStore.setState({ session: null });
    render(<DeleteAccountPage />);
    expect(screen.getByText('What is deleted')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument();
  });

  it('deletes only after the confirmation, and ends the session', async () => {
    deleteAccount.mockResolvedValue(undefined);
    render(<DeleteAccountPage />);
    await click('Delete account');
    expect(deleteAccount).not.toHaveBeenCalled();
    await click('Delete for good');
    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Account deleted')).toBeInTheDocument();
    expect(useUserStore.getState().session).toBeNull();
  });

  it('keeps the session and says why when a match is in progress', async () => {
    deleteAccount.mockRejectedValue({ code: 'AM001', message: 'active_match' });
    render(<DeleteAccountPage />);
    await click('Delete account');
    await click('Delete for good');
    expect(screen.getByRole('alert')).toHaveTextContent('You have a match in progress');
    expect(useUserStore.getState().session).toEqual(session);
  });
});

it('/privacy names who is responsible and how to reach them', () => {
  render(<PrivacyPage />);
  expect(screen.getByText(/Mauricio Suárez Barrera/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /@/ })).toHaveAttribute('href', expect.stringMatching(/^mailto:/));
  expect(screen.getByRole('link', { name: 'Delete account' })).toHaveAttribute('href', '/delete-account');
});
