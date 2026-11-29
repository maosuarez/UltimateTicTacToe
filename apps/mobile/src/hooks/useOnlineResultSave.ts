// Persists a finished online match once: always on-device (storageService),
// and to the cloud only for non-authoritative matches — authoritative ones are
// already recorded server-side by the match RPCs.
import { useEffect, useRef, useState } from 'react';
import { storageService } from '../services/storage.service';
import { supabaseService, isSupabaseConfigured, newId } from '../services/supabase.service';
import { useGameStore } from '../stores/gameStore';
import { useNetworkStore } from '../stores/network.store';
import { useUserStore } from '../stores/userStore';

export type ResultSaveState = 'idle' | 'saving' | 'saved' | 'error';

export function useOnlineResultSave(): ResultSaveState {
  const gameWinner = useGameStore((s) => s.gameWinner);
  const mode = useGameStore((s) => s.mode);
  const [state, setState] = useState<ResultSaveState>('idle');
  const savedRef = useRef(false);

  useEffect(() => {
    if (gameWinner === null) {
      savedRef.current = false;
      setState('idle');
      return;
    }
    if (mode !== 'online' || savedRef.current) return;
    savedRef.current = true;
    setState('saving');

    const { game, playerX, playerO, startedAt } = useGameStore.getState();
    const { wasAuthoritative, mySide } = useNetworkStore.getState();
    const { session } = useUserStore.getState();

    void (async () => {
      try {
        await storageService.appendMatchHistory({
          id: newId(),
          playerXName: playerX,
          playerOName: playerO,
          result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x' : 'o',
          totalMoves: game.history.length,
          playedAt: new Date().toISOString(),
        });
        if (session && !wasAuthoritative && isSupabaseConfigured()) {
          await supabaseService.matches.saveMatch({
            id: newId(),
            mode: 'online',
            playerXId: mySide === 'X' ? session.userId : null,
            playerOId: mySide === 'O' ? session.userId : null,
            playerXName: playerX,
            playerOName: playerO,
            result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x_wins' : 'o_wins',
            totalMoves: game.history.length,
            durationSeconds: Math.max(0, Math.round((Date.now() - Date.parse(startedAt ?? '')) / 1000)) || 0,
            startedAt: startedAt ?? new Date().toISOString(),
            endedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          });
        }
        setState('saved');
      } catch {
        setState('error');
      }
    })();
  }, [gameWinner, mode]);

  return state;
}
