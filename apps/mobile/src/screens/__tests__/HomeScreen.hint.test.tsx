import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return new Proxy(actual, { get: (t, k) => (k === 'Text' || k === 'TextInput' || k === 'ScrollView' || k === 'KeyboardAvoidingView' ? (p: Record<string, unknown>) => createElement(k === 'Text' || k === 'TextInput' ? k : 'View', p) : t[k as keyof typeof t]) });
});
jest.mock('../../services/supabase.service', () => ({ supabaseService: {}, isSupabaseConfigured: () => false }));

import { HomeScreen } from '../HomeScreen';
import { useGameStore } from '../../stores/gameStore';
import { useHomeStore } from '../../stores/homeStore';
import { useUserStore } from '../../stores/userStore';

const HINT = 'Sign in to save match history to the cloud.';
const hint = (): unknown => screen.getByLabelText('Account').props.accessibilityHint;
const account = { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false };
const show = async (state: Partial<ReturnType<typeof useUserStore.getState>>): Promise<void> => {
  useUserStore.setState({ authChecked: true, session: null, isGuest: false, guestName: null, ...state });
  await render(<HomeScreen onNavigate={jest.fn()} />);
};

describe('HomeScreen sign-in hint', () => {
  it('asks a named guest to sign in', async () => {
    await show({ isGuest: true, guestName: 'Guest_7H2K' });
    expect(hint()).toBe(HINT);
  });

  it('asks an anonymous Supabase session to sign in', async () => {
    await show({ session: { ...account, isAnonymous: true } });
    expect(hint()).toBe(HINT);
  });

  it('does not ask a signed-in player', async () => {
    await show({ session: account });
    expect(hint()).toBe('View your account and saved matches.');
  });

  it('shows nothing while the session is still loading', async () => {
    await show({ authChecked: false });
    expect(hint()).toBeUndefined();
  });
});

describe('HomeScreen ways to play', () => {
  const onNavigate = jest.fn();
  beforeEach(async () => {
    onNavigate.mockReset();
    useGameStore.getState().resetGame();
    useHomeStore.setState(useHomeStore.getInitialState());
    useUserStore.setState({ authChecked: true, session: null, isGuest: true, guestName: 'Ana' });
    await render(<HomeScreen onNavigate={onNavigate} />);
  });

  it('starts a game against the chosen rival, named on the button', async () => {
    expect(screen.getByText('Play against Tactician')).toBeTruthy();
    await fireEvent.press(screen.getByText('Strategist'));
    expect(onNavigate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Play against Strategist'));
    expect(onNavigate).toHaveBeenCalledWith('ai');
    expect(useGameStore.getState()).toMatchObject({ isActive: true, mode: 'ai', botLevel: 'hard', playerX: 'Ana' });
  });

  it('looks for an online match with the chosen time, or opens the settings', async () => {
    await fireEvent.press(screen.getByText('Online'));
    expect(screen.queryByText('Strategist')).toBeNull();
    await fireEvent.press(screen.getByText('Play Blitz · 5 min'));
    expect(onNavigate).toHaveBeenLastCalledWith('quick');
    await fireEvent.press(screen.getByText('Rapid'));
    await fireEvent.press(screen.getByText('Play Rapid · 10 min'));
    expect(onNavigate).toHaveBeenLastCalledWith('quick');
    await fireEvent.press(screen.getByText('Custom'));
    await fireEvent.press(screen.getByText('Set up a match'));
    expect(onNavigate).toHaveBeenLastCalledWith('online');
  });

  it('starts a local game with the names typed there', async () => {
    await fireEvent.press(screen.getByText('Local'));
    await fireEvent.changeText(screen.getByLabelText('Player X name'), ' Eva ');
    await fireEvent.press(screen.getByText('Play Eva vs. Player O'));
    expect(onNavigate).toHaveBeenCalledWith('local');
    expect(useGameStore.getState()).toMatchObject({ isActive: true, mode: 'local', playerX: 'Eva', playerO: 'Player O' });
  });

  it('keeps the choice when the player comes back', async () => {
    await fireEvent.press(screen.getByText('Local'));
    await fireEvent.changeText(screen.getByLabelText('Player O name'), 'Leo');
    await screen.unmount();
    await render(<HomeScreen onNavigate={onNavigate} />);
    expect(screen.queryByText('Strategist')).toBeNull();
    expect(screen.getByText('Play Player X vs. Leo')).toBeTruthy();
  });

  it('opens the account', async () => {
    await fireEvent.press(screen.getByLabelText('Account'));
    expect(onNavigate).toHaveBeenCalledWith('profile');
  });
});
