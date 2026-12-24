// Unit-level check that every control keeps a real 44x44 touch area (min size in its own
// style, not hitSlop: Android ignores a hitSlop outside the parent's bounds). The browser
// sweep measures the rendered sizes; this guards the styles on screens it cannot reach.
import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = {
    Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View'),
    Switch: host('Switch'), Modal: (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null),
  };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
jest.mock('../../../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));
jest.mock('../../../hooks/useOAuth', () => ({ useOAuth: () => ({ pending: null, error: null, signIn: jest.fn() }) }));
jest.mock('../../../hooks/useAuthSession', () => ({
  useAuthSession: () => ({ session: null, loading: false, error: null, configured: true, signIn: jest.fn(), signUp: jest.fn(), signOut: jest.fn() }),
}));
jest.mock('../../../services/supabase.service', () => ({
  supabaseService: {
    friends: {
      getFriends: async () => [{ friendship: { id: 'f1' }, profile: { username: 'ann', displayName: 'Ann', rating: 1200 } }],
      getRequests: async () => [{ friendship: { id: 'r1' }, profile: { username: 'bob' } }],
      getSentRequests: async () => [{ friendship: { id: 's1' }, profile: { username: 'eve' } }],
    },
    auth: { getLinkedProviders: async () => ['google'] },
    profile: { getProfile: async () => null },
    matches: { getUserMatches: async () => [] },
    stats: { getRankingEntry: async () => null },
    achievements: { getAll: async () => [{ id: 'on_fire', name: '', description: '', isHidden: false, unlocked: false, unlockedAt: null }] },
    rooms: { listWaiting: async () => [{ id: '1', code: 'ABC-123', hostName: 'Zed', hostElo: 0, timeControl: 'blitz' }], subscribeToWaiting: () => () => undefined },
  },
  isSupabaseConfigured: () => true,
  isPasswordResetAvailable: () => true,
}));

import { MIN_TOUCH } from '../../../theme/touch';
import { TabBar } from '../TabBar';
import { MoreMenu } from '../MoreMenu';
import { ConfirmDialog } from '../ConfirmDialog';
import { ScreenHeader } from '../ScreenHeader';
import { LoginScreen } from '../../../screens/LoginScreen';
import { HomeScreen } from '../../../screens/HomeScreen';
import { ProfileScreen } from '../../../screens/ProfileScreen';
import { FriendsScreen } from '../../../screens/FriendsScreen';
import { AccountSettings } from '../../profile/AccountSettings';
import { EditProfileSheet } from '../../profile/EditProfileSheet';
import { MarkColorsSheet } from '../../profile/MarkColorsSheet';
import { PasswordForm } from '../../profile/PasswordForm';
import { TimeControlPicker, DEFAULT_TIME } from '../../online/TimeControlPicker';
import { ChatPanel } from '../../chat/ChatPanel';
import { QuickChatSheet } from '../../chat/QuickChatSheet';
import { MatchDock } from '../../match/MatchDock';
import { MatchOptionsSheet } from '../../match/MatchOptionsSheet';
import { ProfileGate } from '../../online/ProfileGate';
import { PublicRooms } from '../../online/PublicRooms';
import { OnlineMenu } from '../../online/OnlineMenu';
import { RoomLobby } from '../../online/RoomLobby';
import { OnlineResultView } from '../../online/OnlineResultView';
import { initGame } from '@ultimate-tricki/game-core';
import { BotSetup } from '../../local/BotSetup';
import { useUserStore } from '../../../stores/userStore';

const ROLES = new Set(['button', 'tab', 'radio', 'switch', 'link', 'menuitem']);
const noop = (): void => undefined;

interface Json { type: string; props: Record<string, unknown>; children: Array<Json | string> | null }

function walk(node: Json | Json[] | null, out: Json[] = []): Json[] {
  if (!node) return out;
  if (Array.isArray(node)) { node.forEach((n) => walk(n, out)); return out; }
  // A picture made of controls, such as the final board of a result: nothing in it can be used.
  if (node.props.accessibilityElementsHidden === true) return out;
  out.push(node);
  (node.children ?? []).forEach((c) => typeof c !== 'string' && walk(c, out));
  return out;
}

const controls = (): Json[] =>
  walk(screen.toJSON() as Json | Json[] | null).filter((n) => n.type === 'TextInput' || ROLES.has(String(n.props.accessibilityRole)));

/** Controls whose own style does not guarantee 44x44. */
function undersized(): string[] {
  const bad: string[] = [];
  for (const n of controls()) {
    const s = StyleSheet.flatten(n.props.style as never) ?? {};
    const tall = (s.minHeight ?? s.height ?? 0) >= MIN_TOUCH;
    const wide = n.type === 'TextInput' || (s.minWidth ?? s.width ?? 0) >= MIN_TOUCH || s.flex !== undefined || s.alignSelf === 'stretch';
    if (!tall || !wide) bad.push(`${n.type} ${String(n.props.accessibilityLabel ?? n.props.placeholder ?? '')}`);
  }
  return bad;
}

const checks: Array<[string, () => React.ReactElement]> = [
  ['TabBar', () => <TabBar current="home" onNavigate={noop} />],
  ['MoreMenu', () => <MoreMenu items={[{ screen: 'friends', labelKey: 'tabs.friends', icon: 'users', match: ['friends'] }]} current="home" bottom={60} onSelect={noop} onClose={noop} />],
  ['ScreenHeader back', () => <ScreenHeader title="Settings" onBack={noop} />],
  ['ConfirmDialog', () => <ConfirmDialog visible title="t" message="m" confirmLabel="Do" onConfirm={noop} onCancel={noop} />],
  ['LoginScreen', () => <LoginScreen onSignIn={async () => undefined} onSignUp={async () => undefined} onGuest={noop} />],
  ['HomeScreen', () => <HomeScreen onNavigate={noop} />],
  ['BotSetup', () => <BotSetup onStart={noop} onHome={noop} />],
  ['ProfileScreen', () => <ProfileScreen onNavigate={noop} />],
  ['AccountSettings', () => <AccountSettings userId="u1" />],
  ['EditProfileSheet', () => <EditProfileSheet visible userId="u1" username="nova" avatarUrl={null} onClose={noop} onSaved={noop} />],
  ['MarkColorsSheet', () => <MarkColorsSheet visible onClose={noop} />],
  ['PasswordForm', () => <PasswordForm onCancel={noop} onSaved={noop} />],
  ['FriendsScreen', () => <FriendsScreen onNavigate={jest.fn()} />],
  ['TimeControlPicker', () => <TimeControlPicker value={{ ...DEFAULT_TIME, key: 'custom' }} onChange={noop} />],
  ['ChatPanel', () => <ChatPanel items={[]} onSend={noop} />],
  ['QuickChatSheet', () => <QuickChatSheet visible onClose={noop} onSend={noop} />],
  ['MatchDock', () => <MatchDock height={56} items={[{ icon: 'chat', label: 'Chat', onPress: noop }]} />],
  ['MatchOptionsSheet', () => <MatchOptionsSheet visible title="t" onClose={noop} />],
  ['ProfileGate', () => <ProfileGate failed onRetry={noop} onBack={noop} />],
  ['PublicRooms', () => <PublicRooms onJoin={noop} />],
  ['OnlineMenu', () => <OnlineMenu onCreate={noop} onJoin={noop} onBack={noop} />],
  ['RoomLobby', () => <RoomLobby roomCode="ABC-123" status="connected" players={[]} myPlayerId="a" isHost chatItems={[]} onReady={noop} onStart={noop} onChat={noop} onLeave={noop} />],
  ['OnlineResultView', () => <OnlineResultView game={initGame()} winner="X" mySide="X" reason="grid_victory" playerX="A" playerO="B" stats={{ boardsX: 3, boardsO: 1, durationSeconds: 60 }} saveState="idle" rating={null} offer={{ phase: 'idle', rival: 'B' }} onRematch={noop} onNewRival={noop} onHome={noop} onViewBoard={noop} />],
];

beforeEach(() => {
  useUserStore.setState({ session: { userId: 'u1', email: 'a@b.c', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false } });
});

describe('touch targets', () => {
  it.each(checks)('%s has no control under 44x44', async (_name, element) => {
    await render(element());
    await act(async () => { await Promise.resolve(); });
    expect(controls().length).toBeGreaterThan(0);
    expect(undersized()).toEqual([]);
  });

  it('finds the controls it is meant to check', async () => {
    await render(<TimeControlPicker value={DEFAULT_TIME} onChange={noop} />);
    expect(controls().length).toBe(4);
  });
});
