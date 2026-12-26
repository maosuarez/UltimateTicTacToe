// @vitest-environment jsdom
import { timed } from '@ultimate-tricki/game-core';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PythonAgentError } from '@/types/agent.types';
import { pythonAgentService } from '@/services/native/python-agent.service';
import { useGameStore } from '@/stores/gameStore';
import { useAgentGame } from '../useAgentGame';

const store = () => useGameStore.getState();
const makeMove = vi.spyOn(pythonAgentService, 'makeMove');

beforeEach(() => {
  makeMove.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  store().startAgentGame('Ana', 'py', timed(300), 'X');
});
afterEach(cleanup);

describe('useAgentGame', () => {
  it('plays the move of the agent on its turn', async () => {
    // X opens at sub-board 4, cell 5: O must play in sub-board 5. [4, 7] is its center.
    makeMove.mockResolvedValue({ macroRow: 4, macroCol: 7 });
    const { result } = renderHook(() => useAgentGame('s1'));
    expect(makeMove).not.toHaveBeenCalled();

    act(() => { store().makeMove(4, 5); });
    expect(result.current.isThinking).toBe(true);
    await waitFor(() => expect(store().game.lastMove).toEqual({ sb: 5, cell: 4 }));
    expect(result.current).toEqual({ isThinking: false, error: null });
    expect(makeMove.mock.calls[0][1]).toMatchObject({ activeSubboard: [1, 2], player: -1 });
  });

  it('forfeits on a typed error and never asks again', async () => {
    const error: PythonAgentError = { kind: 'agentException', message: 'ValueError: boom', stderrTail: 'Traceback' };
    makeMove.mockRejectedValue(error);
    const { result, rerender } = renderHook(() => useAgentGame('s1'));

    act(() => { store().makeMove(4, 5); });
    await waitFor(() => expect(result.current.error).toEqual(error));
    expect(store()).toMatchObject({ gameWinner: 'X', terminationReason: 'agent_failure' });

    rerender();
    expect(makeMove).toHaveBeenCalledTimes(1);
    expect(result.current.isThinking).toBe(false);
  });

  it('forfeits when the engine rejects the move', async () => {
    makeMove.mockResolvedValue({ macroRow: 0, macroCol: 0 }); // not in sub-board 5
    const { result } = renderHook(() => useAgentGame('s1'));
    act(() => { store().makeMove(4, 5); });
    await waitFor(() => expect(result.current.error?.kind).toBe('invalid_move'));
    expect(store().gameWinner).toBe('X');
  });

  it('ignores the failure of a game that was already replaced', async () => {
    let fail: (reason: unknown) => void = () => undefined;
    makeMove.mockReturnValue(new Promise((_, reject) => { fail = reject; }));
    const { result } = renderHook(() => useAgentGame('s1'));
    act(() => { store().makeMove(4, 5); });
    act(() => store().startAgentGame('Ana', 'py', timed(300), 'X'));
    await act(async () => fail(new Error('late')));
    expect(store().gameWinner).toBeNull();
    expect(result.current.isThinking).toBe(false);
  });
});
