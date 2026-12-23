import { render, act, screen, fireEvent, waitFor } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  const TextInput = (p: Record<string, unknown>) => createElement('TextInput', p);
  // Modal pulls in the native renderer, which this environment cannot load.
  const Modal = (p: { visible: boolean; children: unknown }) => (p.visible ? createElement('Modal', p) : null);
  // FormScreen's ScrollView and KeyboardAvoidingView need it too.
  const ScrollView = (p: Record<string, unknown>) => createElement('View', p);
  const KeyboardAvoidingView = (p: Record<string, unknown>) => createElement('View', p);
  const stand: Record<string, unknown> = { Text, TextInput, Modal, ScrollView, KeyboardAvoidingView };
  return new Proxy(actual, {
    get: (target, key) => (typeof key === 'string' && key in stand ? stand[key] : target[key as keyof typeof target]),
  });
});
const mockSaveMatch = jest.fn();
let mockConfigured = false;
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { matches: { saveMatch: (...a: unknown[]) => mockSaveMatch(...a), saveMatchMoves: async () => undefined }, profile: { getProfile: async () => null } },
  isSupabaseConfigured: () => mockConfigured,
  newId: () => 'match-1',
}));
const mockChoose = jest.fn();
jest.mock('../../services/ai/bots', () => ({ ...jest.requireActual('../../services/ai/bots'), chooseBotMove: (...a: unknown[]) => mockChoose(...a) }));

import { LocalPlayScreen } from '../LocalPlayScreen';
import { useGameStore } from '../../stores/gameStore';
import { useUserStore } from '../../stores/userStore';
import { storageService } from '../../services/storage.service';
import { buildHistoryRows } from '../../utils/historyRows';

const store = () => useGameStore.getState();
const press = (el: Parameters<typeof fireEvent.press>[0]): Promise<void> => act(async () => { fireEvent.press(el); });

beforeEach(async () => {
  store().resetGame();
  mockChoose.mockReset().mockResolvedValue({ sb: 4, cell: 0 });
  mockSaveMatch.mockReset().mockResolvedValue({});
  mockConfigured = false;
  useUserStore.setState({ session: null, isGuest: true, guestName: 'Ana' });
  await storageService.clearMatchHistory();
});

describe('playing against a bot', () => {
  it('starts from the chosen rival, blocks the board while it thinks and plays its answer', async () => {
    await render(<LocalPlayScreen vsBot onNavigate={jest.fn()} />);
    await press(screen.getByText('Strategist'));
    expect(store()).toMatchObject({ mode: 'ai', botLevel: 'hard', playerX: 'Ana', playerO: 'Strategist (Hard)' });
    expect(mockChoose).not.toHaveBeenCalled();

    await press(screen.getByTestId('cell-0-4'));
    expect(screen.getByText('Thinking…')).toBeTruthy();
    expect(screen.getByTestId('cell-4-4').props.accessibilityState?.disabled ?? screen.getByTestId('cell-4-4').props['aria-disabled']).toBe(true);
    await waitFor(() => expect(store().game.history).toHaveLength(2));
    expect(mockChoose).toHaveBeenCalledTimes(1);
    expect(store().game.lastMove).toEqual({ sb: 4, cell: 0 });
    expect(screen.getByText('Your turn')).toBeTruthy();
  });

  it('drops the answer of a game that was left', async () => {
    let answer: (m: { sb: number; cell: number }) => void = () => undefined;
    mockChoose.mockReturnValue(new Promise((r) => { answer = r; }));
    store().startAiGame('Ana', 'easy');
    store().makeMove(0, 4);
    await render(<LocalPlayScreen vsBot onNavigate={jest.fn()} />);
    const isCancelled = mockChoose.mock.calls[0][2] as () => boolean;
    expect(isCancelled()).toBe(false);
    await act(async () => { store().startAiGame('Ana', 'easy'); });
    expect(isCancelled()).toBe(true);
    await act(async () => { answer({ sb: 4, cell: 0 }); await new Promise((r) => setTimeout(r, 250)); });
    expect(store().game.history).toHaveLength(0);
  });

  it('says it was lost, saves by itself on the phone as the player\'s own loss and offers a rematch with the same bot', async () => {
    store().startAiGame('Ana', 'medium');
    await render(<LocalPlayScreen vsBot onNavigate={jest.fn()} />);
    await act(async () => { store().applyServerTermination('O', 'resignation'); });
    expect(screen.getByText('You lost')).toBeTruthy();
    expect(screen.getByText('Another level')).toBeTruthy();
    const saved = await storageService.getMatchHistory();
    expect(saved).toMatchObject([{ mode: 'ai', mySide: 'X', playerOName: 'Tactician (Medium)', result: 'o' }]);
    expect(buildHistoryRows(null, saved, null)[0]).toMatchObject({ mode: 'ai', label: { kind: 'defeat' }, tone: 'loss' });
    await press(screen.getByText('Rematch'));
    expect(store()).toMatchObject({ mode: 'ai', botLevel: 'medium', gameWinner: null, isActive: true });
  });

  it('saves to a signed-in account as an AI match', async () => {
    mockConfigured = true;
    useUserStore.setState({ session: { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false }, isGuest: false, guestName: null });
    store().startAiGame('nova', 'easy');
    await render(<LocalPlayScreen vsBot onNavigate={jest.fn()} />);
    await act(async () => { store().applyServerTermination('X', 'resignation'); });
    expect(screen.getByText('You won!')).toBeTruthy();
    expect(mockSaveMatch).toHaveBeenCalledWith(expect.objectContaining({ mode: 'ai', playerXId: 'u1', playerOId: null, playerOName: 'Flattie (Easy)', result: 'x_wins' }));
  });

  it('leads a winner to the next level, and after the last one to a rematch', async () => {
    store().startAiGame('Ana', 'medium');
    await render(<LocalPlayScreen vsBot onNavigate={jest.fn()} />);
    await act(async () => { store().applyServerTermination('X', 'resignation'); });
    expect(screen.getByText('Strategist · Hard')).toBeTruthy();
    await press(screen.getByText('Level up'));
    expect(store()).toMatchObject({ mode: 'ai', botLevel: 'hard', playerX: 'Ana', gameWinner: null });
    await act(async () => { store().applyServerTermination('X', 'resignation'); });
    expect(screen.queryByText('Level up')).toBeNull();
    expect(screen.getByText('Rematch')).toBeTruthy();
    await press(screen.getByText('Another level'));
    expect(store().isActive).toBe(false);
  });

  it('leaves no bot behind in the two-player form', async () => {
    store().startAiGame('Ana', 'easy');
    store().resetGame();
    expect(store()).toMatchObject({ mode: 'local', botLevel: null, playerX: 'Player X', playerO: 'Player O' });
  });
});
