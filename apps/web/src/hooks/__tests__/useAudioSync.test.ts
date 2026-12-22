import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { TIME_PRESETS, initGame } from '@ultimate-tricki/game-core';

vi.mock('@/services/audio.service', () => ({
  unlock: vi.fn(), setVolumeMaster: vi.fn(), setVolumeSfx: vi.fn(), 
  playMove: vi.fn(), playSubBoardCapture: vi.fn(), playWin: vi.fn(),
}));

import * as audio from '@/services/audio.service';
import { applyMove } from '@/services/game-engine.service';
import { useGameStore } from '@/stores/gameStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useAudioSync } from '../useAudioSync';

const store = useGameStore.getState;
const sounds = (): number[] => [audio.playMove, audio.playSubBoardCapture, audio.playWin].map((f) => vi.mocked(f).mock.calls.length);

beforeEach(() => {
  store().resetGame();
  useSettingsStore.setState({ volumeMaster: 70, volumeSfx: 80, mutedAll: false });
  vi.clearAllMocks();
});
afterEach(cleanup);

describe('useAudioSync settings', () => {
  it('sends the levels, and 0 while muted', () => {
    renderHook(() => useAudioSync());
    expect(audio.setVolumeMaster).toHaveBeenLastCalledWith(70);
    act(() => useSettingsStore.getState().setVolumeSfx(10));
    expect(audio.setVolumeSfx).toHaveBeenLastCalledWith(10);
    act(() => useSettingsStore.getState().setMutedAll(true));
    expect(audio.setVolumeMaster).toHaveBeenLastCalledWith(0);
    act(() => useSettingsStore.getState().setMutedAll(false));
    expect(audio.setVolumeMaster).toHaveBeenLastCalledWith(70);
  });

  it('unlocks on an interaction', () => {
    renderHook(() => useAudioSync());
    expect(audio.unlock).not.toHaveBeenCalled();
    fireEvent.pointerUp(document.body);
    expect(audio.unlock).toHaveBeenCalledTimes(1);
  });
});

describe('useAudioSync match', () => {
  it('plays one sound per move, capture and result', () => {
    renderHook(() => useAudioSync());
    act(() => store().startLocalGame('Ana', 'Luis', TIME_PRESETS.blitz));
    expect(sounds()).toEqual([0, 0, 0]);
    act(() => { for (const [sb, cell] of [[0, 1], [1, 0], [0, 4], [4, 0]]) store().makeMove(sb, cell); });
    expect(sounds()).toEqual([4, 0, 0]);
    act(() => store().makeMove(0, 7));
    expect(sounds()).toEqual([4, 1, 0]);
    act(() => { store().makeMove(0, 0); store().tickTimer(); });
    expect(sounds()).toEqual([4, 1, 0]);
    act(() => store().resignLocalGame());
    expect(sounds()).toEqual([4, 1, 1]);
  });

  it('plays the moves of the opponent', () => {
    renderHook(() => useAudioSync());
    act(() => { store().startOnlineGame('Ana', 'Luis', TIME_PRESETS.blitz); store().applyRemoteMove(0, 0); });
    expect(sounds()).toEqual([1, 0, 0]);
  });

  it('is silent when a match is restored', () => {
    act(() => { store().startLocalGame('Ana', 'Luis', TIME_PRESETS.blitz); store().makeMove(0, 4); });
    const stored = { ...localStorage };
    act(() => store().resetGame());
    Object.entries(stored).forEach(([k, v]) => localStorage.setItem(k, v));
    renderHook(() => useAudioSync());
    act(() => store().restoreLocalGame());
    expect(store().game.history).toHaveLength(1);
    act(() => store().startOnlineGame('Ana', 'Luis', TIME_PRESETS.blitz, applyMove(initGame(), 0, 4).nextState));
    expect(store().game.history).toHaveLength(1);
    expect(sounds()).toEqual([0, 0, 0]);
  });
});
