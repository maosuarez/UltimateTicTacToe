// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { UNLIMITED } from '@ultimate-tricki/game-core';

const saveMatch = vi.hoisted(() => vi.fn(async () => ({ id: 'saved' })));
const saveMatchMoves = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { matches: { saveMatch, saveMatchMoves } } }));

import { setAppLanguage } from '@/services/i18n';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import { agentIdToStoredName, useSaveCompletedMatch } from '../useSaveCompletedMatch';

const session = { userId: 'u1', email: '', accessToken: 'jwt', refreshToken: '', expiresAt: 0, isAnonymous: false };

beforeEach(() => {
  saveMatch.mockClear();
  useUserStore.setState({ session, isGuest: false, profile: null, refreshAfterMatch: vi.fn().mockResolvedValue(undefined) } as never);
  useGameStore.getState().resetGame();
});
afterEach(async () => { cleanup(); await setAppLanguage('en'); });

describe('how a built-in AI opponent is stored', () => {
  it.each([
    ['builtin.flat_mc.easy', 'Flattie (Easy)'],
    ['builtin.minimax.medium', 'Tactician (Medium)'],
    ['builtin.minimax.hard', 'Strategist (Hard)'],
    ['builtin.minimax.expert', 'AI (Expert)'],
    ['builtin.unknown.hard', 'AI (Hard)'],
    ['builtin.minimax', 'AI'],
  ])('%s is stored as %s', (id, name) => {
    expect(agentIdToStoredName(id)).toBe(name);
  });

  it.each(['en', 'es'] as const)('a game finished while the interface is in %s stores the same, language-neutral name', async (lang) => {
    await setAppLanguage(lang);
    useGameStore.getState().startAiGame('nova', 'builtin.minimax.hard', UNLIMITED, 'X');
    const { rerender } = renderHook(() => useSaveCompletedMatch(useGameStore.getState().gameWinner));
    act(() => useGameStore.getState().applyServerTermination('X', 'resignation'));
    rerender();
    await act(async () => {});
    const [row] = saveMatch.mock.calls[0] as unknown as [{ playerOName: string; mode: string }];
    expect(row).toMatchObject({ playerOName: 'Strategist (Hard)', mode: 'ai' });
    expect(JSON.stringify(row)).not.toMatch(/Difícil|Fácil|Medio|Experto/);
  });

  it('stores the account as O when the bot opened', async () => {
    useUserStore.setState({ profile: { id: 'u1' } } as never);
    useGameStore.getState().startAiGame('nova', 'builtin.minimax.hard', UNLIMITED, 'O');
    const { rerender } = renderHook(() => useSaveCompletedMatch(useGameStore.getState().gameWinner));
    act(() => useGameStore.getState().applyServerTermination('O', 'resignation'));
    rerender();
    await act(async () => {});
    expect((saveMatch.mock.calls as unknown[][])[0][0]).toMatchObject({
      playerXId: null, playerXName: 'Strategist (Hard)', playerOId: 'u1', playerOName: 'nova', result: 'o_wins',
    });
  });
});
