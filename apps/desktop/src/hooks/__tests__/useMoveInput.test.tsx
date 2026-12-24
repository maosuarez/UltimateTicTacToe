// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { initGame } from '@ultimate-tricki/game-core';
import { useSettingsStore } from '@/stores/settingsStore';
import { useMoveInput } from '../useMoveInput';

afterEach(() => { cleanup(); useSettingsStore.setState({ confirmMoves: false }); });

describe('useMoveInput', () => {
  it('plays at once by default', () => {
    const onMove = vi.fn();
    const { result } = renderHook(() => useMoveInput(initGame(), onMove));
    act(() => result.current.play(4, 4));
    expect(onMove).toHaveBeenCalledWith(4, 4);
  });

  it('with confirmation, another cell changes the choice and the same one plays', () => {
    useSettingsStore.setState({ confirmMoves: true });
    const onMove = vi.fn();
    const game = initGame();
    const { result, rerender } = renderHook((props: { game: typeof game }) => useMoveInput(props.game, onMove), { initialProps: { game } });
    act(() => result.current.play(4, 4));
    act(() => result.current.play(4, 5));
    expect(onMove).not.toHaveBeenCalled();
    expect(result.current.pending).toEqual({ sb: 4, cell: 5 });
    act(() => result.current.play(4, 5));
    expect(onMove).toHaveBeenCalledTimes(1);
    rerender({ game: initGame() });
    expect(result.current.pending).toBeNull();
  });
});
