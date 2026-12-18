import { beforeEach, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { TIME_PRESETS, timed } from '@ultimate-tricki/game-core';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('../usePlayerName', () => ({ usePlayerName: () => 'Mao' }));

import { useGameStore } from '@/stores/gameStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { usePlayNow } from '../usePlayNow';

const playNow = (): void => renderHook(() => usePlayNow()).result.current();

beforeEach(() => {
  push.mockClear();
  useGameStore.getState().resetGame();
});

it('starts a local match with the default settings, and later with the last ones', () => {
  playNow();
  expect(push).toHaveBeenCalledWith('/play');
  expect(useGameStore.getState()).toMatchObject({ isActive: true, mode: 'local', playerX: 'Mao', timeControl: TIME_PRESETS.blitz });

  useGameStore.getState().resetGame();
  useSettingsStore.getState().setLocalTimeControl(timed(420, 4));
  playNow();
  expect(useGameStore.getState().timeControl).toEqual(timed(420, 4));
});

it('returns to the match in progress', () => {
  useGameStore.getState().startOnlineGame('Ana', 'Luis', TIME_PRESETS.rapid);
  playNow();
  expect(push).toHaveBeenCalledWith('/play');
  expect(useGameStore.getState()).toMatchObject({ mode: 'online', playerX: 'Ana' });
});
