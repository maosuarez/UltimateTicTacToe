import { renderHook, act } from '@testing-library/react-native';
import { timed } from '@ultimate-tricki/game-core';

// The real wait takes seconds between reads; the hook only needs its outcome.
jest.mock('@ultimate-tricki/game-core', () => {
  const actual = jest.requireActual('@ultimate-tricki/game-core');
  return { ...actual, waitForStoredMatch: (read: () => Promise<unknown>) => actual.waitForStoredMatch(read, { attempts: 3, delayMs: 5 }) };
});

const mockFindMatch = jest.fn();
const mockGetProfile = jest.fn();
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    matches: { findMatch: (id: string) => mockFindMatch(id) },
    profile: { getProfile: (id: string) => mockGetProfile(id) },
  },
  isSupabaseConfigured: () => true,
}));

import { useOnlineRatingResult } from '../useOnlineRatingResult';
import { useNetworkStore } from '../../stores/network.store';
import { useGameStore } from '../../stores/gameStore';
import { useUserStore } from '../../stores/userStore';

const session = { userId: 'u1', email: '', accessToken: 'jwt', refreshToken: '', expiresAt: 0, isAnonymous: false };
const stored = (x: number, o: number, patch: Record<string, unknown> = {}) =>
  ({ id: 'm1', mode: 'online', playerXId: 'u1', playerOId: 'u2', ratingChangeX: x, ratingChangeO: o, ...patch });

function startMatch(matchId: string, side: 'X' | 'O'): void {
  useNetworkStore.setState({ mySide: side });
  useNetworkStore.getState().attachActiveMatch(matchId);
  useGameStore.getState().startOnlineGame('Ana', 'Bob', timed(300));
  useGameStore.getState().makeMove(4, 4);
  useGameStore.getState().makeMove(4, 0);
}

beforeEach(() => {
  jest.clearAllMocks();
  useUserStore.setState({ session, isGuest: false });
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
});
afterEach(() => jest.useRealTimers());

const settle = () => act(async () => { await new Promise<void>((resolve) => setTimeout(resolve, 20)); });

describe('useOnlineRatingResult', () => {
  it.each([
    ['a gain', 'X', 24, -24, 1024],
    ['a loss', 'O', 24, -24, 1176],
    ['a zero change', 'X', 0, 0, 1000],
  ] as const)('shows %s as stored by the server', async (_n, side, x, o, rating) => {
    mockFindMatch.mockResolvedValue(stored(x, o));
    mockGetProfile.mockResolvedValue({ rating });
    const { result } = await renderHook(() => useOnlineRatingResult());
    await act(async () => startMatch('m1', side));
    expect(result.current).toBeNull();
    await act(async () => useGameStore.getState().applyServerTermination('X', 'resignation'));
    await settle();
    expect(result.current).toEqual({ status: 'rated', change: side === 'X' ? x : o, newRating: rating });
  });

  it('shows no number until the stored match arrives', async () => {
    let answer: (m: unknown) => void = () => undefined;
    mockFindMatch.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    mockGetProfile.mockResolvedValue({ rating: 1024 });
    const { result } = await renderHook(() => useOnlineRatingResult());
    await act(async () => startMatch('m1', 'X'));
    await act(async () => useGameStore.getState().applyServerTermination('X', 'resignation'));
    await settle();
    expect(result.current).toEqual({ status: 'waiting' });
    await act(async () => answer(stored(24, -24)));
    await settle();
    expect(result.current).toEqual({ status: 'rated', change: 24, newRating: 1024 });
  });

  it('does not wait for a match the server does not keep, because one player never moved', async () => {
    const { result } = await renderHook(() => useOnlineRatingResult());
    await act(async () => {
      startMatch('m1', 'X');
      useGameStore.getState().startOnlineGame('Ana', 'Bob', timed(300));
    });
    await act(async () => useGameStore.getState().applyServerTermination('X', 'abandonment'));
    expect(result.current).toEqual({ status: 'unrated' });
    expect(mockFindMatch).not.toHaveBeenCalled();
  });

  it('is unrated for a stored match without a second account and while nothing is online', async () => {
    mockFindMatch.mockResolvedValue(stored(0, 0, { playerOId: null }));
    const { result } = await renderHook(() => useOnlineRatingResult());
    await act(async () => startMatch('m1', 'X'));
    await act(async () => useGameStore.getState().applyServerTermination('X', 'resignation'));
    await settle();
    expect(result.current).toEqual({ status: 'unrated' });
    expect(mockGetProfile).not.toHaveBeenCalled();
  });

  it('is unrated for a casual match between two accounts', async () => {
    mockFindMatch.mockResolvedValue(stored(0, 0, { isRated: false }));
    const { result } = await renderHook(() => useOnlineRatingResult());
    await act(async () => startMatch('m1', 'X'));
    await act(async () => useGameStore.getState().applyServerTermination('X', 'resignation'));
    await settle();
    expect(result.current).toEqual({ status: 'unrated' });
    expect(mockGetProfile).not.toHaveBeenCalled();
  });

  it('gives up as unavailable and shows no number while waiting', async () => {
    mockFindMatch.mockResolvedValue(null);
    const { result } = await renderHook(() => useOnlineRatingResult());
    await act(async () => startMatch('m1', 'X'));
    await act(async () => useGameStore.getState().applyServerTermination('X', 'timeout'));
    expect(result.current).toEqual({ status: 'waiting' });
    await settle();
    expect(result.current).toEqual({ status: 'unavailable' });
  });

  it('never shows a late answer from an earlier match in the next one', async () => {
    const answers = new Map<string, (m: unknown) => void>();
    mockFindMatch.mockImplementation((id: string) => new Promise((resolve) => answers.set(id, resolve)));
    mockGetProfile.mockResolvedValue({ rating: 1500 });
    const { result } = await renderHook(() => useOnlineRatingResult());
    await act(async () => startMatch('m1', 'X'));
    await act(async () => useGameStore.getState().applyServerTermination('X', 'resignation'));
    await act(async () => { useGameStore.getState().resetGame(); useNetworkStore.getState().reset(); });
    await act(async () => startMatch('m2', 'X'));
    await act(async () => useGameStore.getState().applyServerTermination('O', 'resignation'));
    expect(result.current).toEqual({ status: 'waiting' });

    await act(async () => answers.get('m1')?.(stored(24, -24)));
    await settle();
    expect(result.current).toEqual({ status: 'waiting' });

    await act(async () => answers.get('m2')?.(stored(-12, 12, { id: 'm2' })));
    await settle();
    expect(result.current).toEqual({ status: 'rated', change: -12, newRating: 1500 });
  });
});
