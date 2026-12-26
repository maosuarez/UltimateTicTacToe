import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return new Proxy(actual, { get: (t, k) => (k === 'Text' || k === 'TextInput' || k === 'ScrollView' || k === 'KeyboardAvoidingView' ? (p: Record<string, unknown>) => createElement(k === 'Text' || k === 'TextInput' ? k : 'View', p) : t[k as keyof typeof t]) });
});
let mockConfigured = false;
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { profile: { getProfile: async () => ({ username: 'nova', avatarUrl: null, rating: 1000 }) } },
  isSupabaseConfigured: () => mockConfigured,
}));
let mockHeight = 640;
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 360, height: mockHeight }),
  useSafeAreaInsets: () => ({ top: 34, bottom: 48, left: 0, right: 0 }),
}));

import { HomeScreen } from '../HomeScreen';
import { useGameStore } from '../../stores/gameStore';
import { useOpeningStore } from '../../stores/opening.store';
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
    // With this balance the draw always gives X.
    useOpeningStore.setState({ ai: -10 });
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

  it('looks for an online match with the chosen time, or opens the settings in one tap', async () => {
    await fireEvent.press(screen.getByText('Online'));
    expect(screen.queryByText('Strategist')).toBeNull();
    await fireEvent.press(screen.getByText('Play Blitz · 5+3'));
    expect(onNavigate).toHaveBeenLastCalledWith('quick');
    await fireEvent.press(screen.getByText('Rapid'));
    await fireEvent.press(screen.getByText('Play Rapid · 10+5'));
    expect(onNavigate).toHaveBeenLastCalledWith('quick');
    await fireEvent.press(screen.getByText('Custom'));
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

describe('HomeScreen on common phones', () => {
  afterEach(() => { mockHeight = 640; mockConfigured = false; });

  it.each([[779, true], [640, false]])('at 360x%i dp, full rows and who starts: %s', async (height, rows) => {
    mockHeight = height;
    useHomeStore.setState({ ...useHomeStore.getInitialState(), mode: 'local' });
    await show({ isGuest: true, guestName: 'Ana' });
    expect(screen.queryByText('Pass the phone after each turn.') !== null).toBe(rows);
  });

  it('shows the picture of the account in the header', async () => {
    mockConfigured = true;
    await show({ session: account });
    await act(async () => {});
    expect(screen.queryByTestId('icon-user', { includeHiddenElements: true })).toBeNull();
  });

  it('shows a generic person to a guest', async () => {
    await show({ isGuest: true, guestName: 'Ana' });
    expect(screen.getByTestId('icon-user', { includeHiddenElements: true })).toBeTruthy();
  });
});
