'use client';

// The choices of Create Game and what starting each kind of match does.
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { TIME_PRESETS, customTimeControl } from '@ultimate-tricki/game-core';
import type { TimeControl, TimeControlKey } from '@ultimate-tricki/types';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { useQuickMatch } from '@/hooks/useQuickMatch';
import { useGameStore } from '@/stores/gameStore';
import { useLiveMatchStore } from '@/stores/liveMatch.store';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUserStore } from '@/stores/userStore';

/** The bots only play in the apps. */
export type CreateMode = 'local' | 'online' | 'private';

export interface CreateGame {
  mode: CreateMode;
  setMode: (mode: CreateMode) => void;
  time: TimeControlKey;
  setTime: (time: TimeControlKey) => void;
  custom: { minutes: number; increment: number };
  setCustom: (custom: { minutes: number; increment: number }) => void;
  /** Private rooms only; casual unless the host says otherwise. */
  rated: boolean;
  setRated: (rated: boolean) => void;
  timeControl: TimeControl;
  searching: boolean;
  /** Starts the game, or opens the room; `quick` looks for a rival first. */
  start: (quick?: boolean) => Promise<void>;
}

export function useCreateGame(playerName: string): CreateGame {
  const { t } = useTranslation();
  const router = useRouter();
  const { createRoom, joinRoom, reset } = useOnlineGame(() => {});
  const quickMatch = useQuickMatch({ createRoom, joinRoom, reset });
  const [mode, setMode] = useState<CreateMode>('local');
  const [time, setTime] = useState<TimeControlKey>('blitz');
  const [custom, setCustom] = useState({ minutes: 7, increment: 4 });
  const [rated, setRated] = useState(false);
  const [searching, setSearching] = useState(false);
  const loadRating = useUserStore((s) => s.loadRating);
  const startLocalGame = useGameStore((s) => s.startLocalGame);
  const setLocalTimeControl = useSettingsStore((s) => s.setLocalTimeControl);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const timeControl = time === 'custom' ? customTimeControl(custom.minutes, custom.increment) : TIME_PRESETS[time];

  const start = async (quick = false): Promise<void> => {
    const { isBlocked, blockNewMatch } = useLiveMatchStore.getState();
    if (mode === 'local') {
      if (isBlocked()) return;
      setLocalTimeControl(timeControl);
      startLocalGame(playerName, t('game.player2'), timeControl);
      router.push('/play');
      return;
    }
    if (searching || (await blockNewMatch())) return;
    if (mode === 'online' && quick) {
      setSearching(true);
      if (!(await quickMatch(timeControl, playerName, () => mounted.current))) return;
    } else {
      // Guests have no profile and are never rated; 0 hides the rating in the room list.
      const hostRating = (await loadRating()) ?? 0;
      if (mode === 'online') createRoom(playerName, true, hostRating, timeControl);
      else createRoom(playerName, false, hostRating, timeControl, rated);
    }
    router.push('/lobby');
  };

  return { mode, setMode, time, setTime, custom, setCustom, rated, setRated, timeControl, searching, start };
}
