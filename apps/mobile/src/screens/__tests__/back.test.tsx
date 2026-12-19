// Back controls on screens that are not tabs go through the screen history (same as Android Back).
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = { Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View'), ActivityIndicator: host('View'), Modal: (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null) };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
jest.mock('../../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('../../hooks/useAndroidBack', () => ({ useAndroidBack: () => undefined }));
jest.mock('../../hooks/useAuthSession', () => ({
  useAuthSession: () => ({ authChecked: true, session: { userId: 'u' }, isGuest: false, signIn: jest.fn(), signUp: jest.fn(), enterAsGuest: jest.fn() }),
}));
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    profile: { getProfile: async () => null },
    stats: { getUserStats: async () => null },
    achievements: { getAll: async () => [] },
  },
  isSupabaseConfigured: () => true,
}));
jest.mock('../HomeScreen', () => ({
  HomeScreen: (p: { onNavigate: (s: string) => void }) => {
    const { createElement } = jest.requireActual('react');
    const { Pressable } = jest.requireActual('react-native');
    return createElement(Pressable, { accessibilityLabel: 'to-profile', onPress: () => p.onNavigate('profile') });
  },
}));
jest.mock('../LocalPlayScreen', () => ({ LocalPlayScreen: () => null }));
jest.mock('../OnlineScreen', () => ({ OnlineScreen: () => null }));
jest.mock('../RankingScreen', () => ({ RankingScreen: () => null }));
jest.mock('../HistoryScreen', () => ({ HistoryScreen: () => null }));
jest.mock('../FriendsScreen', () => ({ FriendsScreen: () => null }));
jest.mock('../LoginScreen', () => ({ LoginScreen: () => null }));
jest.mock('../../components/ui/TabBar', () => ({ TabBar: () => null }));

import App from '../../../App';
import { useUserStore } from '../../stores/userStore';

const openFromProfile = async (label: string): Promise<void> => {
  await act(async () => { fireEvent.press(screen.getByLabelText(label)); });
};

describe('back button on secondary screens', () => {
  beforeEach(async () => {
    useUserStore.setState({ session: { userId: 'u', email: 'a@b.c', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false } });
    await render(<App />);
  });

  it.each([['Settings', 'Settings'], ['Achievements', 'Achievements']])('%s returns to the screen that opened it', async (label, title) => {
    await act(async () => { fireEvent.press(screen.getByLabelText('to-profile')); });
    expect(screen.queryByLabelText('Back')).toBeNull(); // Profile is a tab: no back control
    await openFromProfile(label);
    expect(screen.getByText(title)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Back')); });
    expect(screen.queryByLabelText('Back')).toBeNull();
    expect(screen.getByText('Profile')).toBeTruthy(); // the screen that opened it, not a fixed one
  });
});
