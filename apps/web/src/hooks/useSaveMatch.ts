'use client';

import { useEffect, useState } from 'react';
import type { MoveHistory, Player } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';
import { useAchievementNewsStore } from '@/stores/achievementNews.store';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/** Saves the finished match to the account of the signed-in player. */
export function useSaveMatch(durationSeconds: number): { saveState: SaveState; saveMatch: () => Promise<void> } {
  const startedAt = useGameStore((s) => s.startedAt);
  const [saveState, setSaveState] = useState<SaveState>('idle');

  useEffect(() => setSaveState('idle'), [startedAt]);

  const saveMatch = async (): Promise<void> => {
    const { session } = useUserStore.getState();
    const { game, gameWinner, mode, playerX, playerO, localSide } = useGameStore.getState();
    if (!session || session.isAnonymous || gameWinner === null) return;
    setSaveState('saving');
    // Snapshot now — the store may reset while the saves are in flight.
    const history: MoveHistory[] = [...game.history];
    const mySide: Player | null = mode === 'online' ? useNetworkStore.getState().mySide : localSide;
    const now = new Date().toISOString();
    try {
      const saved = await supabaseService.matches.saveMatch({
        id: crypto.randomUUID(),
        mode,
        playerXId: mySide === 'O' ? null : session.userId,
        playerOId: mySide === 'O' ? session.userId : null,
        playerXName: playerX,
        playerOName: playerO,
        result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x_wins' : 'o_wins',
        totalMoves: history.length,
        durationSeconds,
        startedAt: startedAt ?? now,
        endedAt: now,
        createdAt: now,
      });
      // Move log for replays. timestamp_ms is ms since match start (int4);
      // per-move timing isn't tracked, so moves are spread evenly.
      await supabaseService.matches.saveMatchMoves(saved.id, history.map((m, i) => ({
        moveNumber: i + 1,
        player: m.by === 'X' ? 'x' : 'o',
        macroRow: Math.floor(m.sb / 3),
        macroCol: m.sb % 3,
        microRow: Math.floor(m.cell / 3),
        microCol: m.cell % 3,
        timestampMs: Math.round((durationSeconds * 1000 * (i + 1)) / history.length),
      })));
      setSaveState('saved');
      // The match insert trigger has updated stats/rating — re-fetch profile,
      // recent matches, and ranking everywhere useCurrentUser is mounted.
      useUserStore.getState().invalidateProfile();
      void useAchievementNewsStore.getState().check();
    } catch (err) {
      console.error('[matches] saveMatch failed:', err);
      setSaveState('error');
    }
  };

  return { saveState, saveMatch };
}
