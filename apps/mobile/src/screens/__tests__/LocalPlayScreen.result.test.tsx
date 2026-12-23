import { render, act, screen, fireEvent } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
jest.mock('../../components/game/Board', () => ({ Board: () => null }));
jest.mock('../../components/game/Mark', () => ({ Mark: () => null }));
const mockSave = jest.fn();
const mockMoves = jest.fn();
let mockConfigured = true;
let mockSeq = 0;
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { matches: { saveMatch: (...a: unknown[]) => mockSave(...a), saveMatchMoves: (...a: unknown[]) => mockMoves(...a) } },
  isSupabaseConfigured: () => mockConfigured,
  newId: () => `match-${++mockSeq}`,
}));

import { LocalPlayScreen } from '../LocalPlayScreen';
import { useGameStore } from '../../stores/gameStore';
import { useUserStore } from '../../stores/userStore';
import { runBackInterceptors } from '../../utils/backRegistry';
import { storageService } from '../../services/storage.service';
import { initGame, timed } from '@ultimate-tricki/game-core';
import type { AuthSession } from '../../services/supabase.service';

const account: AuthSession = { userId: 'u1', email: 'a@b.c', accessToken: 't', refreshToken: 'r', expiresAt: 0, isAnonymous: false };
const press = async (text: string): Promise<void> => { await act(async () => { fireEvent.press(screen.getByText(text)); }); };

/** A finished game: X took boards 0-2 and the game, O took board 3; 125 s long. */
function finish(winner: 'X' | 'O' | 'draw'): void {
  const game = initGame();
  if (winner !== 'draw') {
    [0, 1, 2].forEach((i) => { game.sb[i].winner = winner; });
    game.sb[3].winner = winner === 'X' ? 'O' : 'X';
  }
  game.history = Array.from({ length: 31 }, (_, n) => ({ n: n + 1, by: n % 2 ? 'O' : 'X', sb: 0, cell: 0 } as const));
  useGameStore.setState({ game, startedAt: new Date(Date.now() - 125_000).toISOString(), gameWinner: winner });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  mockSave.mockReset();
  mockMoves.mockReset().mockResolvedValue(undefined);
  mockSeq = 0;
  mockConfigured = true;
  useUserStore.setState({ session: null, isGuest: true });
  useGameStore.getState().resetGame();
  useGameStore.getState().startLocalGame('Ana', 'Ben', timed(180));
});

const render_ = async (nav = jest.fn()) => { await render(<LocalPlayScreen onNavigate={nav} />); await act(async () => {}); return nav; };

const history = () => storageService.getMatchHistory();

describe('local result', () => {
  it('shows the winner by name, the score and the real duration, with what to play next', async () => {
    finish('X');
    await render_();
    expect(screen.getByText('Ana won!')).toBeTruthy();
    expect(screen.getByLabelText('Ana 3, Ben 1')).toBeTruthy();
    expect(screen.getByText('Three boards in a row · 2:05')).toBeTruthy();
    expect(screen.getByText('Ana vs. Ben')).toBeTruthy();
    for (const action of ['Rematch', 'Other players', 'Home', 'View board']) expect(screen.getByText(action)).toBeTruthy();
  });

  it('shows a draw without a winner', async () => {
    finish('draw');
    await render_();
    expect(screen.getByText('Draw')).toBeTruthy();
    expect(screen.getByText('Nobody made a line · 2:05')).toBeTruthy();
  });

  it('announces the result as a header and live region', async () => {
    finish('O');
    await render_();
    const title = screen.getByText('Ben won!');
    expect(title.props.accessibilityRole).toBe('header');
    expect(title.props.accessibilityLiveRegion).toBe('polite');
  });

  it('Rematch keeps names and settings and starts at once', async () => {
    finish('X');
    await render_();
    await press('Rematch');
    const s = useGameStore.getState();
    expect([s.playerX, s.playerO, s.gameWinner, s.isActive, s.game.history.length]).toEqual(['Ana', 'Ben', null, true, 0]);
    expect(s.timeControl).toEqual(timed(180));
    expect(screen.queryByText('Rematch')).toBeNull();
  });

  it('Other players goes back to the names', async () => {
    finish('X');
    await render_();
    await press('Other players');
    expect(useGameStore.getState().isActive).toBe(false);
    expect(screen.getByText('Start game')).toBeTruthy();
  });

  it('Home leaves without asking', async () => {
    finish('X');
    const nav = await render_();
    await press('Home');
    expect(screen.queryByText('Leave this game?')).toBeNull();
    expect(nav).toHaveBeenCalledWith('home');
    expect(useGameStore.getState().isActive).toBe(false);
  });

  it('Android Back goes home without a leave question', async () => {
    finish('X');
    const nav = await render_();
    await act(async () => { expect(runBackInterceptors()).toBe(true); });
    expect(screen.queryByText('Leave this game?')).toBeNull();
    expect(nav).toHaveBeenCalledWith('home');
  });

  it('opens the final board and comes back', async () => {
    finish('X');
    await render_();
    await press('View board');
    expect(screen.getByText('Back to result')).toBeTruthy();
    await press('Back to result');
    expect(screen.getByText('Rematch')).toBeTruthy();
  });
});

describe('local result saving', () => {
  const signIn = (): void => useUserStore.setState({ session: account, isGuest: false });
  const offline = new TypeError('Network request failed');

  it('goes by itself to the cloud for a signed-in account, once', async () => {
    signIn();
    mockSave.mockResolvedValue({});
    finish('X');
    await render_();
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave.mock.calls[0][0]).toMatchObject({
      id: 'match-1', mode: 'local', playerXId: 'u1', playerOId: null, playerXName: 'Ana', playerOName: 'Ben', result: 'x_wins', totalMoves: 31, durationSeconds: 125,
    });
    expect(screen.queryByText(/save/i)).toBeNull();
    expect(await history()).toEqual([]);
  });

  it('goes to the phone for a guest, once, even after looking at the board', async () => {
    finish('O');
    await render_();
    await press('View board');
    await press('Back to result');
    expect(mockSave).not.toHaveBeenCalled();
    expect(await history()).toEqual([expect.objectContaining({ id: 'match-1', result: 'o', totalMoves: 31, mode: 'local', ownerId: null })]);
  });

  it('keeps an anonymous session on the phone', async () => {
    useUserStore.setState({ session: { ...account, isAnonymous: true }, isGuest: false });
    finish('X');
    await render_();
    expect(mockSave).not.toHaveBeenCalled();
    expect(await history()).toHaveLength(1);
  });

  it('reports a failed cloud save readably, retries with the same id, then succeeds', async () => {
    signIn();
    mockSave.mockRejectedValueOnce(offline).mockResolvedValueOnce({});
    finish('X');
    await render_();
    expect(screen.getByText(/Could not save to your account\. Could not reach the server/)).toBeTruthy();
    expect(screen.queryByText(/Network request failed/)).toBeNull();
    await press('Retry');
    expect(mockSave).toHaveBeenCalledTimes(2);
    expect(mockSave.mock.calls[1][0].id).toBe(mockSave.mock.calls[0][0].id);
    expect(screen.queryByText(/Could not save/)).toBeNull();
  });

  it('treats a retry after a lost answer (id already stored) as saved', async () => {
    signIn();
    mockSave.mockRejectedValueOnce(offline).mockRejectedValueOnce({ code: '23505', message: 'duplicate key' });
    finish('X');
    await render_();
    await press('Retry');
    expect(screen.queryByText(/Could not save/)).toBeNull();
  });

  it('stores the moves for replays, and a retry completes them without a second match', async () => {
    signIn();
    mockSave.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505', message: 'duplicate key' });
    mockMoves.mockRejectedValueOnce(offline);
    finish('X');
    const game = useGameStore.getState().game;
    useGameStore.setState({ game: { ...game, history: [{ n: 1, by: 'X', sb: 5, cell: 7 }, { n: 2, by: 'O', sb: 7, cell: 0 }] } });
    await render_();
    expect(screen.getByText(/Could not save/)).toBeTruthy();
    await press('Retry');
    expect(screen.queryByText(/Could not save/)).toBeNull();
    const [id, rows] = mockMoves.mock.calls[1];
    expect(id).toBe(mockSave.mock.calls[0][0].id);
    expect(rows).toMatchObject([
      { moveNumber: 1, player: 'x', macroRow: 1, macroCol: 2, microRow: 2, microCol: 1 },
      { moveNumber: 2, player: 'o', macroRow: 2, macroCol: 1, microRow: 0, microCol: 0 },
    ]);
  });

  it('offers the phone after a cloud failure and links the copy to the cloud id', async () => {
    signIn();
    mockSave.mockRejectedValue(offline);
    finish('X');
    await render_();
    await press('Save on this device instead');
    expect(screen.queryByText(/Could not save/)).toBeNull();
    expect(await history()).toEqual([expect.objectContaining({ id: 'match-1', cloudId: 'match-1', ownerId: 'u1' })]);
  });

  it('saves the next game although the answer for this one is still missing', async () => {
    signIn();
    let fail: (e: Error) => void = () => undefined;
    mockSave.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; })).mockResolvedValueOnce({});
    finish('X');
    await render_();
    await press('Rematch');
    await act(async () => { finish('O'); useGameStore.setState({ startedAt: new Date(Date.now() - 5_000).toISOString() }); });
    expect(mockSave.mock.calls.map(([m]) => [m.id, m.result])).toEqual([['match-1', 'x_wins'], ['match-2', 'o_wins']]);
    // The late failure belongs to the first game, not to the one on screen.
    await act(async () => { fail(offline); });
    expect(screen.queryByText(/Could not save/)).toBeNull();
  });
});
