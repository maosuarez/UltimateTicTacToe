import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return new Proxy(actual, { get: (t, k) => (k === 'Text' || k === 'ScrollView' ? (p: Record<string, unknown>) => createElement(k === 'Text' ? 'Text' : 'View', p) : t[k as keyof typeof t]) });
});
jest.mock('../../services/supabase.service', () => ({ supabaseService: {}, isSupabaseConfigured: () => false }));

import { HomeScreen } from '../HomeScreen';
import { useUserStore } from '../../stores/userStore';

const HINT = 'Sign in to save match history to the cloud.';
const account = { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false };
const show = async (state: Partial<ReturnType<typeof useUserStore.getState>>): Promise<void> => {
  useUserStore.setState({ authChecked: true, session: null, isGuest: false, guestName: null, ...state });
  await render(<HomeScreen onNavigate={jest.fn()} />);
};

describe('HomeScreen sign-in hint', () => {
  it('asks a named guest to sign in', async () => {
    await show({ isGuest: true, guestName: 'Guest_7H2K' });
    expect(screen.getByText(HINT)).toBeTruthy();
  });

  it('asks an anonymous Supabase session to sign in', async () => {
    await show({ session: { ...account, isAnonymous: true } });
    expect(screen.getByText(HINT)).toBeTruthy();
  });

  it('does not ask a signed-in player', async () => {
    await show({ session: account });
    expect(screen.queryByText(HINT)).toBeNull();
    expect(screen.getByText('View your account and saved matches.')).toBeTruthy();
  });

  it('shows nothing while the session is still loading', async () => {
    await show({ authChecked: false });
    expect(screen.queryByTestId('account-hint')).toBeNull();
  });
});

describe('HomeScreen ways to play', () => {
  it.each([['Play vs AI', 'ai'], ['Online Multiplayer', 'online'], ['Local PvP', 'local'], ['Account', 'account']])('%s opens its screen', async (title, target) => {
    useUserStore.setState({ authChecked: true, session: account });
    const onNavigate = jest.fn();
    await render(<HomeScreen onNavigate={onNavigate} />);
    await fireEvent.press(screen.getByText(title));
    expect(onNavigate).toHaveBeenCalledWith(target);
  });
});
