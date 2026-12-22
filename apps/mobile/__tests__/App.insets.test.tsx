import { act, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

// Every screen is a stub: only the safe-area wiring of App is under test.
const mockEdges: (string[] | undefined)[] = [];
jest.mock('react-native-safe-area-context', () => {
  const lib = require('react-native-safe-area-context/jest/mock').default;
  const { createElement } = jest.requireActual('react');
  return {
    ...lib,
    SafeAreaView: (p: { edges?: string[] }) => {
      mockEdges.push(p.edges);
      return createElement('SafeAreaView', p);
    },
  };
});
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
const mockAuth = { authChecked: true, session: { userId: 'u' } as { userId: string } | null, isGuest: false, signIn: jest.fn(), signUp: jest.fn(), enterAsGuest: jest.fn() };
jest.mock('../src/hooks/useAuthSession', () => ({ useAuthSession: () => mockAuth }));
jest.mock('../src/hooks/useAndroidBack', () => ({ useAndroidBack: () => undefined }));
let mockNavigate: (s: string) => void = () => undefined;
jest.mock('../src/screens/HomeScreen', () => ({ HomeScreen: (p: { onNavigate: (s: string) => void }) => { mockNavigate = p.onNavigate; return null; } }));
jest.mock('../src/screens/LocalPlayScreen', () => ({ LocalPlayScreen: () => null }));
jest.mock('../src/screens/OnlineScreen', () => ({ OnlineScreen: () => null }));
jest.mock('../src/screens/AccountScreen', () => ({ AccountScreen: () => null }));
jest.mock('../src/screens/RankingScreen', () => ({ RankingScreen: () => null }));
jest.mock('../src/screens/HistoryScreen', () => ({ HistoryScreen: () => null }));
jest.mock('../src/screens/FriendsScreen', () => ({ FriendsScreen: () => null }));
jest.mock('../src/screens/AchievementsScreen', () => ({ AchievementsScreen: () => null }));
jest.mock('../src/screens/ProfileScreen', () => ({ ProfileScreen: () => null }));
jest.mock('../src/screens/SettingsScreen', () => ({ SettingsScreen: () => null }));
jest.mock('../src/screens/LoginScreen', () => ({ LoginScreen: () => null }));
jest.mock('../src/components/ui/TabBar', () => ({ TabBar: () => require('react').createElement('View', { testID: 'tabbar' }) }));
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return new Proxy(actual, { get: (target, key) => (key === 'ActivityIndicator' ? () => createElement('View') : target[key as keyof typeof target]) });
});

import App from '../App';
import { MAX_CONTENT } from '../src/theme/layout';

const lastEdges = (): string[] | undefined => mockEdges[mockEdges.length - 1];
const NO_BOTTOM = ['top', 'left', 'right'];
const ALL = ['top', 'bottom', 'left', 'right'];

beforeEach(() => {
  mockEdges.length = 0;
  mockAuth.authChecked = true;
  mockAuth.session = { userId: 'u' };
});

describe('App safe areas', () => {
  it('leaves the bottom inset to the tab bar on screens that have one', async () => {
    await render(<App />);
    expect(lastEdges()).toEqual(NO_BOTTOM);
    expect(screen.getByTestId('tabbar')).toBeTruthy();
  });

  it('applies the bottom inset itself where there is no tab bar', async () => {
    await render(<App />);
    for (const target of ['local', 'ai', 'online']) {
      await act(async () => mockNavigate(target));
      expect(lastEdges()).toEqual(ALL);
      expect(screen.queryByTestId('tabbar')).toBeNull();
    }
    await act(async () => mockNavigate('home'));
    expect(lastEdges()).toEqual(NO_BOTTOM);
  });

  it('applies all insets on the loading and login screens', async () => {
    mockAuth.authChecked = false;
    const view = await render(<App />);
    expect(lastEdges()).toEqual(ALL);
    mockAuth.authChecked = true;
    mockAuth.session = null;
    await view.rerender(<App />);
    expect(lastEdges()).toEqual(ALL);
  });
});

describe('App content width', () => {
  it('keeps screens in a centred column on wide windows', async () => {
    mockAuth.session = { userId: 'u' };
    await render(<App />);
    const column = screen.getByTestId('content-column');
    expect(StyleSheet.flatten(column.props.style)).toMatchObject({ maxWidth: MAX_CONTENT, alignSelf: 'center', width: '100%' });
    // The tab bar is not inside it: its background must reach the screen edges.
    expect(within(column).queryByTestId('tabbar')).toBeNull();
  });
});
