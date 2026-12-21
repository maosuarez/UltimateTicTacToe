// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import i18n, { setAppLanguage } from '@/services/i18n';

vi.mock('@/hooks/useActiveMatchGuard', () => ({
  useActiveMatchGuard: () => ({ isBlocked: false, closeBlockedModal: vi.fn() }), resumeIfActiveMatchExists: vi.fn(),
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    profile: { checkUsernameAvailable: vi.fn() },
    rooms: {
      listWaiting: async () => [{ id: 'r1', code: 'ABC-123', hostName: 'ana', hostElo: 1200, timeControl: 'blitz', exactTime: null, status: 'waiting', createdAt: new Date(Date.now() - 5 * 60_000).toISOString(), isPublic: true }],
      subscribeToWaiting: () => () => {},
    },
  },
}));
vi.mock('@/services/updater.service', () => ({ checkForUpdate: vi.fn(async () => null), getCurrentVersion: vi.fn(async () => '1.2.3'), relaunchApp: vi.fn() }));
vi.mock('@/hooks/useAdmin', () => ({ useAdmin: () => ({ isAdmin: false }) }));
vi.mock('@/components/auth/OAuthButtons', () => ({ OAuthButtons: () => null }));
vi.mock('@/components/game/MetaBoard', () => ({ MetaBoard: () => null }));
vi.mock('@/services/native/python-agent.service', () => ({ pythonAgentService: { listAgents: async () => [], startSession: vi.fn(), importAgent: vi.fn(), openAgentsFolder: vi.fn(), saveTemplate: vi.fn() } }));

const { ViewLogin } = await import('@/pages/LoginPage');
const { ViewCreate } = await import('@/pages/CreatePage');
const { ViewJoin } = await import('@/pages/JoinPage');
const { ViewLobby } = await import('@/pages/LobbyPage');
const { ViewSettings } = await import('@/pages/SettingsPage');
const { ViewDeveloperAgents } = await import('@/pages/DeveloperAgentsPage');
const { GameIdle } = await import('@/components/game/GameIdle');
const { SignOutDialog } = await import('@/components/auth/SignOutDialog');
const { FlagModal } = await import('@/components/game/FlagModal');
const { DisconnectedDialog, QuickSettingsDialog } = await import('@/components/navigation/AppDialogs');
const { ShortcutsGuideOverlay } = await import('@/components/navigation/ShortcutsGuideOverlay');
const { ActiveMatchBlockedModal } = await import('@/components/ui/ActiveMatchBlockedModal');
const { ResultModal } = await import('@/components/game/ResultModal');
const { LobbyFailed } = await import('@/components/lobby/LobbyFailed');
const { StatusBarConnection } = await import('@/components/navigation/StatusBarConnection');
const { useNetworkStore } = await import('@/stores/network.store');
const { useUserStore } = await import('@/stores/userStore');

const nav = { navigate: vi.fn(), blueColor: '#00f', redColor: '#f00' };
const login = { navigate: vi.fn(), blueColor: '#00f', onSignIn: vi.fn(), onSignUp: vi.fn(), onGuest: vi.fn(), onForgotPassword: vi.fn() };
const result = {
  kind: 'victory' as const, winner: 'X' as const, terminationReason: 'grid_victory' as const, playerX: 'nova', playerO: 'Flattie (Difícil)',
  xCaptures: 3, oCaptures: 1, movesCount: 24, durationSeconds: 125, mode: 'ai' as const, blueColor: '#00f', redColor: '#f00',
  onClose: vi.fn(), onNavigateHome: vi.fn(), onNavigateReplay: vi.fn(), onRematch: vi.fn(),
};

const screens: Record<string, () => ReactElement> = {
  'Sign in': () => <ViewLogin {...login} />,
  'Create game': () => <ViewCreate {...nav} playerName="nova" onCreateRoom={vi.fn(() => 'ABC-123')} />,
  'Join game': () => <ViewJoin {...nav} />,
  Lobby: () => <ViewLobby {...nav} />,
  'Lobby in a room': () => {
    useNetworkStore.setState({
      status: 'connected', isHost: true, isPublic: false, roomCode: 'ABC-DEF', myName: 'nova', myPlayerId: 'me', mySide: 'X',
      players: [{ playerId: 'me', name: 'nova', side: 'X', isHost: true, ready: true, elo: 1200, ping: 0 }],
      chatItems: [
        { from: 'system', text: '', at: Date.UTC(2026, 11, 19, 15, 5), kind: 'sys', notice: { key: 'lobby.sys.created', name: 'nova' } },
        { from: 'ana', text: 'hola', at: Date.UTC(2026, 11, 19, 15, 6), kind: 'msg' },
      ],
    });
    return <ViewLobby {...nav} />;
  },
  Settings: () => <ViewSettings navigate={vi.fn()} blueColor="#00f" />,
  'Python agents': () => <ViewDeveloperAgents navigate={vi.fn()} />,
  'No active game': () => <GameIdle navigate={vi.fn()} />,
  'Lobby failure': () => <LobbyFailed reason="no_host" roomCode="ABC-123" onRetry={vi.fn()} onLeave={vi.fn()} />,
  'Result dialog': () => <ResultModal {...result} />,
  'Sign out dialog': () => {
    useUserStore.setState({ signOutDialogOpen: true });
    return <SignOutDialog />;
  },
  'Resign dialog': () => <FlagModal onClose={vi.fn()} onResign={vi.fn()} />,
  'Connection lost dialog': () => <DisconnectedDialog onBack={vi.fn()} navigate={vi.fn()} />,
  'Quick settings dialog': () => <QuickSettingsDialog onClose={vi.fn()} />,
  'Shortcuts guide': () => <ShortcutsGuideOverlay onClose={vi.fn()} />,
  'Match in progress dialog': () => <ActiveMatchBlockedModal isOpen onClose={vi.fn()} navigate={vi.fn()} />,
  'Status bar': () => <StatusBarConnection signedIn guest={false} />,
};

const ENGLISH = [
  /\bSign In\b/, /\bCreate Account\b/, /\bContinue as Guest\b/, /\bForgot\b/, /\bRemember me\b/, /\bPassword\b/,
  /\bCreate Game\b/, /\bJoin Game\b/, /\bGame Mode\b/, /\bTime Control\b/, /\bSummary\b/, /\bSpectators\b/, /\bLocal\b/,
  /\bRoom Code\b/, /\bPlayers\b/, /\bBack to\b/, /\bRetry\b/, /\bCancel\b/, /\bResign\b/, /\bVictory\b/, /\bRematch\b/,
  /\bView Replay\b/, /\bBoards\b/, /\bDuration\b/, /\bLoading\b/, /\bSearch\b/, /\bReload\b/, /\bNo Active Game\b/,
  /\bConnection Lost\b/, /\bQuick Settings\b/, /\bMatch in Progress\b/, /\bSigned in\b/, /\bKeyboard shortcuts\b/, /\bYOU\b/,
  /\bAgents\b/, /\bDeveloper\b/, /\bCommunication Protocol\b/, /\bApplication\b/, /\bAppearance\b/, /\bAccount\b/,
];

beforeEach(() => {
  useNetworkStore.getState().reset();
  useUserStore.setState({ profile: { id: 'me', username: 'nova', rating: 1200 } as never, isGuest: false });
});
afterEach(async () => { cleanup(); await setAppLanguage('en'); void i18n; });

describe.each(Object.entries(screens))('%s', (_name, screen) => {
  it('has no English sentence when the interface is Spanish', async () => {
    await setAppLanguage('es');
    const { baseElement } = render(screen());
    const text = baseElement.textContent ?? '';
    for (const word of ENGLISH) expect(text, String(word)).not.toMatch(word);
  });

  it('is not empty in English', () => {
    const { baseElement } = render(screen());
    expect((baseElement.textContent ?? '').trim().length).toBeGreaterThan(3);
  });
});

describe('a screen follows a language change without remounting', () => {
  it('Create game switches from English to Spanish in place', async () => {
    const { baseElement } = render(screens['Create game']());
    expect(baseElement.textContent).toContain('Game Mode');
    await import('react').then(({ act }) => act(async () => { await setAppLanguage('es'); }));
    expect(baseElement.textContent).toContain('Modo de juego');
    expect(baseElement.textContent).not.toContain('Game Mode');
  });
});
