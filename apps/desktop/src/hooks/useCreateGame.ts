// The choices of Create Game and what starting each kind of match does.
import { useEffect, useRef, useState } from 'react';
import { TIME_PRESETS, customTimeControl } from '@ultimate-tricki/game-core';
import type { ScreenName, TimeControl, TimeControlKey } from '@ultimate-tricki/types';
import { AI_AGENTS } from '@/config/aiAgents';
import { useGameStore } from '@/stores/gameStore';
import { useLiveMatchStore } from '@/stores/liveMatch.store';
import { useUserStore } from '@/stores/userStore';
import { DEFAULT_PLAYER_NAME, SECOND_PLAYER_NAME } from '@/utils/playerName';
import type { StartQuickMatch } from './useQuickMatch';

export type CreateMode = 'local' | 'ai' | 'online' | 'private';
export type BotLevel = keyof typeof AI_AGENTS;

export interface CreateGameOptions {
  navigate: (screen: ScreenName) => void;
  playerName: string;
  onCreateRoom?: (playerName: string, isPublic: boolean, hostElo: number, timeControl: TimeControl, rated?: boolean) => string;
  onQuickMatch?: StartQuickMatch;
}

export interface CreateGame {
  mode: CreateMode;
  setMode: (mode: CreateMode) => void;
  level: BotLevel;
  setLevel: (level: BotLevel) => void;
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

export function useCreateGame({ navigate, playerName, onCreateRoom, onQuickMatch }: CreateGameOptions): CreateGame {
  const [mode, setMode] = useState<CreateMode>('local');
  const [level, setLevel] = useState<BotLevel>('easy');
  const [time, setTime] = useState<TimeControlKey>('blitz');
  const [custom, setCustom] = useState({ minutes: 7, increment: 4 });
  const [rated, setRated] = useState(false);
  const [searching, setSearching] = useState(false);
  const startLocalGame = useGameStore((s) => s.startLocalGame);
  const startAiGame = useGameStore((s) => s.startAiGame);
  // Guests have no profile and are never rated; 0 hides the rating in the room list.
  const hostRating = useUserStore((s) => s.profile?.rating ?? 0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const timeControl = time === 'custom' ? customTimeControl(custom.minutes, custom.increment) : TIME_PRESETS[time];

  const start = async (quick = false): Promise<void> => {
    const myName = playerName.trim() || DEFAULT_PLAYER_NAME;
    const { isBlocked, blockNewMatch } = useLiveMatchStore.getState();
    if (mode === 'local' || mode === 'ai') {
      if (isBlocked()) return;
      if (mode === 'local') startLocalGame(myName, SECOND_PLAYER_NAME, timeControl);
      else startAiGame(myName, AI_AGENTS[level].id, timeControl);
      navigate('game');
      return;
    }
    if (!onCreateRoom || searching) return;
    if (await blockNewMatch()) return;
    if (mode === 'private') {
      onCreateRoom(playerName, false, hostRating, timeControl, rated);
    } else if (quick && onQuickMatch) {
      setSearching(true);
      const found = await onQuickMatch(timeControl, playerName, () => mounted.current);
      if (!found) return;
    } else {
      onCreateRoom(playerName, true, hostRating, timeControl);
    }
    navigate('lobby');
  };

  return { mode, setMode, level, setLevel, time, setTime, custom, setCustom, rated, setRated, timeControl, searching, start };
}
