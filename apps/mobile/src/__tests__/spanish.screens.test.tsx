// The main screens in both languages: the expected words show, and no translation key leaks to the screen.
import { render, act, screen, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const FlatList = (p: { data: unknown[]; renderItem: (i: { item: unknown }) => unknown; keyExtractor: (i: unknown) => string; ListHeaderComponent?: unknown; ListEmptyComponent?: unknown }) =>
    createElement('View', null, p.ListHeaderComponent, p.data.length === 0 ? p.ListEmptyComponent : p.data.map((item) => createElement('View', { key: p.keyExtractor(item) }, p.renderItem({ item }))));
  const stand: Record<string, unknown> = {
    FlatList, Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View'), Switch: host('Switch'),
    Modal: (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null),
  };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});

const mockApi = { getFriends: jest.fn(), getRequests: jest.fn(), getUserMatches: jest.fn(), getGlobalRanking: jest.fn(), listWaiting: jest.fn(), getMatchHistory: jest.fn(), getProfile: jest.fn(), getRankingEntry: jest.fn(), getAll: jest.fn() };
jest.mock('../services/supabase.service', () => ({
  supabaseService: {
    friends: { getFriends: (...a: unknown[]) => mockApi.getFriends(...a), getRequests: (...a: unknown[]) => mockApi.getRequests(...a), getSentRequests: async () => [] },
    matches: { getUserMatches: (...a: unknown[]) => mockApi.getUserMatches(...a) },
    profile: { getProfile: (...a: unknown[]) => mockApi.getProfile(...a) },
    stats: { getGlobalRanking: (...a: unknown[]) => mockApi.getGlobalRanking(...a), getRankingEntry: (...a: unknown[]) => mockApi.getRankingEntry(...a) },
    achievements: { getAll: (...a: unknown[]) => mockApi.getAll(...a) },
    auth: { getLinkedProviders: async () => ['google'] },
    rooms: { listWaiting: (...a: unknown[]) => mockApi.listWaiting(...a), subscribeToWaiting: () => () => undefined },
  },
  isSupabaseConfigured: () => true,
  isPasswordResetAvailable: () => true,
}));
jest.mock('../services/storage.service', () => ({ storageService: { getMatchHistory: () => mockApi.getMatchHistory(), getLanguagePreference: jest.fn(), setLanguagePreference: jest.fn() } }));
jest.mock('../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));
jest.mock('../hooks/useOAuth', () => ({ useOAuth: () => ({ pending: null, error: 'cancelled', signIn: jest.fn() }) }));

import i18n from '../services/i18n';
import { HomeScreen } from '../screens/HomeScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { FriendsScreen } from '../screens/FriendsScreen';
import { HistoryScreen } from '../screens/HistoryScreen';
import { RankingScreen } from '../screens/RankingScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { TabBar } from '../components/ui/TabBar';
import { OnlineMenu } from '../components/online/OnlineMenu';
import { RoomLobby } from '../components/online/RoomLobby';
import { LocalSetupForm } from '../components/local/LocalSetupForm';
import { BotSetup } from '../components/local/BotSetup';
import { LocalResultView } from '../components/local/LocalResultView';
import { Board } from '../components/game/Board';
import { useUserStore } from '../stores/userStore';
import type { AuthSession } from '../services/supabase.service';
import { initGame } from '@ultimate-tricki/game-core';

const KEY_LEAK = /"(common|tabs|format|home|login|auth|errors|result|matchMode|players|bot|board|settings|avatars|match|signOutDialog|account|history|ranking|friends|achievements|profile|local|ai|save|online|lobby|rated|chat)\.[A-Za-z_]+/;
const flush = (): Promise<void> => act(async () => {});
const noKeys = (): void => { expect(JSON.stringify(screen.toJSON(), (k, v) => (k === 'ref' ? undefined : v))).not.toMatch(KEY_LEAK); };
const account = { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false } as AuthSession;

beforeEach(() => {
  Object.values(mockApi).forEach((f) => f.mockReset());
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  mockApi.getMatchHistory.mockResolvedValue([]);
  mockApi.getFriends.mockResolvedValue([]);
  mockApi.getRequests.mockResolvedValue([]);
  mockApi.getUserMatches.mockResolvedValue([]);
  mockApi.getGlobalRanking.mockResolvedValue([]);
  mockApi.listWaiting.mockResolvedValue([]);
  mockApi.getProfile.mockResolvedValue({ username: 'nova', rating: 1000 });
  mockApi.getRankingEntry.mockResolvedValue({ profile: { id: 'u1', username: 'nova', avatarUrl: null, rating: 1000 }, stats: { totalMatches: 3, wins: 2, winStreak: 2 }, rank: 7 });
  mockApi.getAll.mockResolvedValue([{ id: 'first_blood', name: '', description: '', isHidden: false, unlocked: true, unlockedAt: '2026-12-01T10:00:00Z' }, { id: 'centurion', name: '', description: '', isHidden: false, unlocked: false, unlockedAt: null }]);
  useUserStore.setState({ session: account, authChecked: true, isGuest: false, guestName: null });
});
afterEach(async () => { jest.restoreAllMocks(); await i18n.changeLanguage('en'); });

// [language, words each screen must show]
describe('choosing Español in Profile', () => {
  it('changes the visible text at once', async () => {
    await render(<ProfileScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText('Profile')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Español')); });
    expect(screen.getByText('Perfil')).toBeTruthy();
    expect(screen.queryByText('Profile')).toBeNull();
    noKeys();
  });
});

describe.each([
  ['en', { home: 'Choose how you want to play.', tabs: ['Play', 'Ranking', 'More'], more: ['Friends', 'History', 'Profile'], login: 'Continue as Guest', settings: 'Clear local match history', friends: 'Every X needs an O', history: 'Your best games will live here', ranking: 'The board is empty', profile: 'Your ELO', menu: 'Create room', lobby: 'Waiting for an opponent to join…', local: 'Start game', result: 'Rematch' }],
  ['es', { home: 'Elige cómo quieres jugar.', tabs: ['Jugar', 'Ranking', 'Más'], more: ['Amigos', 'Historial', 'Perfil'], login: 'Continuar como invitado', settings: 'Borrar el historial local', friends: 'Toda X necesita una O', history: 'Tus mejores partidas vivirán aquí', ranking: 'El tablero está vacío', profile: 'Tu ELO', menu: 'Crear sala', lobby: 'Esperando a que se una un rival…', local: 'Iniciar partida', result: 'Revancha' }],
] as const)('screens in %s', (lng, words) => {
  beforeEach(async () => { await i18n.changeLanguage(lng); });

  it('Home and the tab bar', async () => {
    await render(<><HomeScreen onNavigate={jest.fn()} /><TabBar current="home" onNavigate={jest.fn()} /></>);
    expect(screen.getByLabelText(words.home)).toBeTruthy();
    for (const label of words.tabs) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    for (const label of words.tabs) expect(screen.getByLabelText(label)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(words.tabs[2]));
    for (const label of words.more) expect(screen.getByLabelText(label)).toBeTruthy();
    noKeys();
  });

  it('Login, with an OAuth error', async () => {
    await render(<LoginScreen onSignIn={jest.fn()} onSignUp={jest.fn()} onGuest={jest.fn()} />);
    expect(screen.getByText(lng === 'es' ? 'Se canceló el inicio de sesión.' : 'Sign-in was cancelled.')).toBeTruthy();
    noKeys();
    await fireEvent.press(screen.getByText(lng === 'es' ? 'Invitado' : 'Guest'));
    expect(screen.getByText(words.login)).toBeTruthy();
    noKeys();
  });

  it('Profile settings', async () => {
    mockApi.getMatchHistory.mockResolvedValue([{ id: 'l1' }]);
    await render(<ProfileScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText(words.settings)).toBeTruthy();
    noKeys();
  });

  it('Friends, History, Ranking and Profile', async () => {
    for (const [ui, text] of [[<FriendsScreen key="f" onNavigate={jest.fn()} />, words.friends], [<HistoryScreen key="h" onNavigate={jest.fn()} />, words.history], [<RankingScreen key="r" onNavigate={jest.fn()} />, words.ranking]] as const) {
      const view = await render(ui);
      await flush();
      await flush();
      expect(screen.getByText(text)).toBeTruthy();
      noKeys();
      await view.unmount();
    }
    await render(<ProfileScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText(words.profile)).toBeTruthy();
    noKeys();
  });

  it('Online menu, lobby and local setup', async () => {
    const view = await render(<OnlineMenu onCreate={jest.fn()} onJoin={jest.fn()} onBack={jest.fn()} />);
    await flush();
    expect(screen.getByText(words.menu)).toBeTruthy();
    noKeys();
    await view.unmount();
    await render(<RoomLobby roomCode="ABC-123" status="connected" players={[{ playerId: 'p', name: 'Ana', side: 'X', isHost: true, ready: false, elo: 0, ping: 0 }]} myPlayerId="p" isHost chatItems={[{ at: 1, kind: 'sys', notice: { key: 'lobby.sys.joined', name: 'Ben' } }]} onReady={jest.fn()} onStart={jest.fn()} onChat={jest.fn()} onLeave={jest.fn()} />);
    expect(screen.getByText(words.lobby)).toBeTruthy();
    expect(screen.getByText(lng === 'es' ? 'Ben se unió' : 'Ben joined')).toBeTruthy();
    noKeys();
  });

  it('choice of bot', async () => {
    await render(<BotSetup onStart={jest.fn()} onHome={jest.fn()} />);
    await flush();
    expect(screen.getByText(lng === 'es' ? 'Difícil' : 'Hard')).toBeTruthy();
    noKeys();
  });

  it('local setup, result and board labels', async () => {
    const view = await render(<LocalSetupForm onStart={jest.fn()} onHome={jest.fn()} />);
    expect(screen.getByText(words.local)).toBeTruthy();
    expect(screen.getByLabelText(lng === 'es' ? 'Nombre del jugador X' : 'Player X name').props.value).toBe(lng === 'es' ? 'Jugador X' : 'Player X');
    await view.unmount();
    const stats = { boardsX: 2, boardsO: 1, durationSeconds: 0 };
    const save = { target: 'device', status: 'idle', savedTo: null, error: null, save: jest.fn(), saveOnDevice: jest.fn() } as const;
    const result = await render(<LocalResultView game={initGame()} winner="X" reason="grid_victory" playerX="Player X" playerO="Ben" botLevel={null} stats={stats} save={save} onRematch={jest.fn()} onPlayLevel={jest.fn()} onChoose={jest.fn()} onHome={jest.fn()} onViewBoard={jest.fn()} />);
    expect(screen.getByText(words.result)).toBeTruthy();
    expect(screen.getByText(lng === 'es' ? '¡Ganó Jugador X!' : 'Player X won!')).toBeTruthy();
    expect(screen.getByText(lng === 'es' ? 'Línea en el tablero' : 'Three boards in a row')).toBeTruthy();
    noKeys();
    await result.unmount();
    await render(<Board game={initGame()} canInteract onMove={jest.fn()} />);
    expect(screen.getByLabelText(lng === 'es' ? 'Subtablero 1, casilla 1' : 'Sub-board 1, cell 1')).toBeTruthy();
  });
});
