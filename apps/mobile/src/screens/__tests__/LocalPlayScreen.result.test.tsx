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
const flush = (): Promise<void> => act(async () => {});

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

const render_ = async (nav = jest.fn()) => { await render(<LocalPlayScreen onNavigate={nav} />); return nav; };

describe('local result summary', () => {
  it('shows the winner by name, boards, moves and real duration after a win', async () => {
    finish('X');
    await render_();
    expect(screen.getByText('X (Ana) won')).toBeTruthy();
    expect(screen.getByLabelText('Moves: 31')).toBeTruthy();
    expect(screen.getByLabelText('Boards X: 3')).toBeTruthy();
    expect(screen.getByLabelText('Boards O: 1')).toBeTruthy();
    expect(screen.getByLabelText('Duration: 02:05')).toBeTruthy();
    expect(screen.getByText('Rematch')).toBeTruthy();
    expect(screen.getByText('Save match')).toBeTruthy();
    expect(screen.getByText('Home')).toBeTruthy();
  });

  it('shows a draw without a winner', async () => {
    finish('draw');
    await render_();
    expect(screen.getByText('Draw')).toBeTruthy();
    expect(screen.getByLabelText('Boards X: 0')).toBeTruthy();
  });

  it('announces the result as a header and live region', async () => {
    finish('O');
    await render_();
    const title = screen.getByText('O (Ben) won');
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

  it('keeps the final board reachable', async () => {
    finish('X');
    await render_();
    await press('View final board');
    expect(screen.getByText('Back to result')).toBeTruthy();
    await press('Back to result');
    expect(screen.getByText('Rematch')).toBeTruthy();
  });
});

describe('local result Save', () => {
  it('goes to the cloud for a signed-in account, once even when tapped twice', async () => {
    useUserStore.setState({ session: account, isGuest: false });
    mockSave.mockResolvedValue({});
    finish('X');
    await render_();
    expect(screen.getByText('Saves to your account')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Save match')); fireEvent.press(screen.getByText('Save match')); });
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave.mock.calls[0][0]).toMatchObject({
      id: 'match-1', mode: 'local', playerXId: 'u1', playerOId: null, playerXName: 'Ana', playerOName: 'Ben', result: 'x_wins', totalMoves: 31, durationSeconds: 125,
    });
    expect(screen.getByText('Saved to your account')).toBeTruthy();
    expect(await storageService.getMatchHistory()).toEqual([]);
  });

  it('goes to the phone for a guest, once', async () => {
    finish('O');
    await render_();
    expect(screen.getByText('Saves on this device')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Save match')); fireEvent.press(screen.getByText('Save match')); });
    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.getByText('Saved on this device')).toBeTruthy();
    expect(await storageService.getMatchHistory()).toEqual([
      expect.objectContaining({ id: 'match-1', result: 'o', totalMoves: 31, mode: 'local', ownerId: null }),
    ]);
  });

  it('keeps an anonymous session on the phone', async () => {
    useUserStore.setState({ session: { ...account, isAnonymous: true }, isGuest: false });
    finish('X');
    await render_();
    await press('Save match');
    expect(mockSave).not.toHaveBeenCalled();
    expect(await storageService.getMatchHistory()).toHaveLength(1);
  });

  it('reports a failed cloud save readably, retries with the same id, then succeeds', async () => {
    useUserStore.setState({ session: account, isGuest: false });
    mockSave.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValueOnce({});
    finish('X');
    await render_();
    await press('Save match');
    expect(screen.getByText(/Could not save to your account\. Could not reach the server/)).toBeTruthy();
    expect(screen.queryByText(/Network request failed/)).toBeNull();
    await press('Retry');
    expect(mockSave).toHaveBeenCalledTimes(2);
    expect(mockSave.mock.calls[1][0].id).toBe(mockSave.mock.calls[0][0].id);
    expect(screen.getByText('Saved to your account')).toBeTruthy();
  });

  it('treats a retry after a lost answer (id already stored) as saved', async () => {
    useUserStore.setState({ session: account, isGuest: false });
    mockSave.mockRejectedValueOnce(new TypeError('Network request failed')).mockRejectedValueOnce({ code: '23505', message: 'duplicate key' });
    finish('X');
    await render_();
    await press('Save match');
    await press('Retry');
    expect(screen.getByText('Saved to your account')).toBeTruthy();
  });

  it('stores the moves for replays, and a retry completes them without a second match', async () => {
    useUserStore.setState({ session: account, isGuest: false });
    mockSave.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505', message: 'duplicate key' });
    mockMoves.mockRejectedValueOnce(new TypeError('Network request failed'));
    finish('X');
    const game = useGameStore.getState().game;
    useGameStore.setState({ game: { ...game, history: [{ n: 1, by: 'X', sb: 5, cell: 7 }, { n: 2, by: 'O', sb: 7, cell: 0 }] } });
    await render_();
    await press('Save match');
    expect(screen.queryByText('Saved to your account')).toBeNull();
    await press('Retry');
    expect(screen.getByText('Saved to your account')).toBeTruthy();
    const [id, rows] = mockMoves.mock.calls[1];
    expect(id).toBe(mockSave.mock.calls[0][0].id);
    expect(rows).toMatchObject([
      { moveNumber: 1, player: 'x', macroRow: 1, macroCol: 2, microRow: 2, microCol: 1 },
      { moveNumber: 2, player: 'o', macroRow: 2, macroCol: 1, microRow: 0, microCol: 0 },
    ]);
  });

  it('offers the phone after a cloud failure and links the copy to the cloud id', async () => {
    useUserStore.setState({ session: account, isGuest: false });
    mockSave.mockRejectedValue(new TypeError('Network request failed'));
    finish('X');
    await render_();
    await press('Save match');
    await press('Save on this device instead');
    expect(screen.getByText('Saved on this device')).toBeTruthy();
    expect(await storageService.getMatchHistory()).toEqual([expect.objectContaining({ id: 'match-1', cloudId: 'match-1', ownerId: 'u1' })]);
  });

  it('does not carry the saved state into the rematch', async () => {
    finish('X');
    await render_();
    await press('Save match');
    await press('Rematch');
    finish('O');
    await act(async () => { useGameStore.setState({ startedAt: new Date(Date.now() - 5_000).toISOString() }); });
    await flush();
    expect(screen.getByText('Save match')).toBeTruthy();
  });
});
