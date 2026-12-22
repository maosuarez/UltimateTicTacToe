// Account, signed in: same name as Profile, same matches as History, and nothing hidden without motion.
import { render, act, screen, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = {
    Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View'),
    Modal: (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null),
  };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});

const mockProfile = jest.fn();
const mockRemote = jest.fn();
const mockLocal = jest.fn();
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    auth: { getCurrentSession: async () => ({ userId: 'me', email: 'a@b.c' }), onAuthStateChange: () => () => {} },
    profile: { getProfile: (...a: unknown[]) => mockProfile(...a) },
    matches: { getUserMatches: (...a: unknown[]) => mockRemote(...a) },
  },
  isSupabaseConfigured: () => true,
  isPasswordResetAvailable: () => true,
}));
jest.mock('../../services/storage.service', () => ({ storageService: { getMatchHistory: () => mockLocal() } }));
jest.mock('../../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));

import { AccountScreen } from '../AccountScreen';
import { Reveal } from '../../components/ui/Reveal';
import { Text } from 'react-native';
import { useUserStore } from '../../stores/userStore';
import type { AuthSession } from '../../services/supabase.service';

const cloud = (i: number) => ({
  id: `c${i}`, mode: 'ai', playerXId: 'me', playerOId: null, playerXName: 'nova', playerOName: 'Flattie (Easy)', result: 'x_wins',
  totalMoves: 30 + i, endedAt: `2026-12-0${i}T10:00:00Z`,
});
const flush = (): Promise<void> => act(async () => {});

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockProfile.mockReset().mockResolvedValue({ username: 'nova', rating: 1234 });
  mockRemote.mockReset().mockResolvedValue([]);
  mockLocal.mockReset().mockResolvedValue([]);
  useUserStore.setState({ session: { userId: 'me', email: 'a@b.c' } as unknown as AuthSession, authChecked: true, isGuest: false });
});
afterEach(() => { jest.restoreAllMocks(); });

describe('AccountScreen, signed in', () => {
  it('shows the player, and goes back from the header', async () => {
    const back = jest.fn();
    await render(<AccountScreen onBack={back} onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText('nova')).toBeTruthy();
    expect(screen.getByText('a@b.c')).toBeTruthy();
    expect(screen.getByText('Rating 1234')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('Back')); });
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('joins cloud and phone matches, shows the five latest and links to the rest', async () => {
    mockRemote.mockResolvedValue([1, 2, 3, 4, 5, 6].map(cloud));
    mockLocal.mockResolvedValue([
      { id: 'dup', cloudId: 'c6', mode: 'ai', mySide: 'X', ownerId: 'me', playerXName: 'nova', playerOName: 'Flattie (Easy)', result: 'x', totalMoves: 36, playedAt: '2026-12-06T10:00:01Z' },
      { id: 'phone', mode: 'local', playerXName: 'Ann', playerOName: 'Bob', result: 'draw', totalMoves: 50, playedAt: '2026-12-07T10:00:00Z' },
    ]);
    const navigate = jest.fn();
    await render(<AccountScreen onBack={jest.fn()} onNavigate={navigate} />);
    await flush();
    const labels = screen.getAllByLabelText(/versus/).map((n) => String(n.props.accessibilityLabel));
    expect(labels.map((l) => l.match(/(\d+) moves/)?.[1])).toEqual(['50', '36', '35', '34', '33']);
    await act(async () => { fireEvent.press(screen.getByText('See all')); });
    expect(navigate).toHaveBeenCalledWith('history');
  });

  it('waits for the cloud before listing, so rows do not move once shown', async () => {
    let answer: (v: unknown) => void = () => {};
    mockRemote.mockReturnValue(new Promise((r) => { answer = r; }));
    mockLocal.mockResolvedValue([{ id: 'phone', mode: 'local', playerXName: 'Ann', playerOName: 'Bob', result: 'draw', totalMoves: 50, playedAt: '2026-12-01T09:00:00Z' }]);
    await render(<AccountScreen onBack={jest.fn()} onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByLabelText('Loading matches…')).toBeTruthy();
    expect(screen.queryAllByLabelText(/versus/)).toHaveLength(0);
    await act(async () => { answer([cloud(2)]); });
    expect(screen.getAllByLabelText(/versus/)).toHaveLength(2);
  });

  it('stands in with the email when the profile fails, and says so', async () => {
    mockProfile.mockRejectedValue(new TypeError('Network request failed'));
    await render(<AccountScreen onBack={jest.fn()} onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getAllByText('a@b.c')).toHaveLength(2);
    expect(screen.getByText('Retry')).toBeTruthy();
  });
});

describe('Reveal', () => {
  it('with reduced motion the content is in its place at once', async () => {
    await render(<Reveal order={4}><Text>hi</Text></Reveal>);
    await flush();
    const style = StyleSheet.flatten((screen.toJSON() as unknown as { props: { style: object } }).props.style) as { opacity: number; transform: Array<{ translateY: number }> };
    expect(style.opacity).toBe(1);
    expect(style.transform[0].translateY).toBe(0);
  });
});
