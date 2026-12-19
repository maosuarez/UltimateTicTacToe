import { useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { supabaseService, newId } from '../services/supabase.service';
import { storageService } from '../services/storage.service';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

// Saves the finished local game: always on-device, and to the account when signed in.
export function useLocalMatchSave(userId: string | null) {
  const [localSaveState, setLocalSaveState] = useState<SaveState>('idle');
  const [cloudSaveState, setCloudSaveState] = useState<SaveState>('idle');

  const saveLocal = async (): Promise<void> => {
    const { gameWinner, playerX, playerO, game } = useGameStore.getState();
    if (gameWinner === null) return;
    setLocalSaveState('saving');
    try {
      await storageService.appendMatchHistory({
        id: newId(),
        playerXName: playerX,
        playerOName: playerO,
        result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x' : 'o',
        totalMoves: game.history.length,
        playedAt: new Date().toISOString(),
      });
      setLocalSaveState('saved');
    } catch {
      setLocalSaveState('error');
    }
  };

  const saveCloud = async (): Promise<void> => {
    const { gameWinner, playerX, playerO, game, startedAt } = useGameStore.getState();
    if (!userId || gameWinner === null) return;
    setCloudSaveState('saving');
    try {
      await supabaseService.matches.saveMatch({
        id: newId(),
        mode: 'local',
        playerXId: userId,
        playerOId: null,
        playerXName: playerX,
        playerOName: playerO,
        result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x_wins' : 'o_wins',
        totalMoves: game.history.length,
        durationSeconds: 0,
        startedAt: startedAt ?? new Date().toISOString(),
        endedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });
      setCloudSaveState('saved');
    } catch (err) {
      console.error('[matches] saveMatch failed:', err);
      setCloudSaveState('error');
    }
  };

  const resetSaves = (): void => {
    setLocalSaveState('idle');
    setCloudSaveState('idle');
  };

  return { localSaveState, cloudSaveState, saveLocal, saveCloud, resetSaves };
}
