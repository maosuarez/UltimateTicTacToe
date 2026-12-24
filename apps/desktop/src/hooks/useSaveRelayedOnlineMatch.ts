import { useEffect, useRef } from 'react';
import type { MoveHistory, Player } from '@ultimate-tricki/types';
import { useAchievementNewsStore } from '@/stores/achievementNews.store';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { supabaseService } from '@/services/supabase.service';
import { matchSeconds } from '@/utils/matchDuration';

/**
 * Saves an online match that the server did not record (the opponent has no
 * account), when it ends and only from the host. An authoritative match is
 * archived server-side the instant it ends, so saving it again here would
 * create a second row.
 */
export function useSaveRelayedOnlineMatch(gameWinner: Player | 'draw' | null): void {
  const savedRef = useRef(false);

  useEffect(() => {
    const game = useGameStore.getState();
    if (game.mode !== 'online') return;
    if (gameWinner === null) { savedRef.current = false; return; }
    if (savedRef.current) return;
    const { isGuest, session, refreshAfterMatch } = useUserStore.getState();
    if (isGuest || !session) return;
    const { wasAuthoritative, isHost, mySide } = useNetworkStore.getState();
    if (wasAuthoritative) {
      // Archived server-side; useStoredMatchRefresh refreshes once it is stored.
      savedRef.current = true;
      return;
    }
    if (!isHost) return;
    savedRef.current = true;

    const durationSeconds = matchSeconds(game, Date.now());
    const now = new Date().toISOString();
    const history: MoveHistory[] = [...game.game.history];
    const userId = session.userId;
    const matchData = {
      id:              crypto.randomUUID(),
      mode:            'online' as const,
      playerXId:       mySide === 'O' ? null : userId,
      playerOId:       mySide === 'O' ? userId : null,
      playerXName:     game.playerX,
      playerOName:     game.playerO,
      result:          gameWinner === 'draw' ? ('draw' as const) : gameWinner === 'X' ? ('x_wins' as const) : ('o_wins' as const),
      totalMoves:      history.length,
      durationSeconds,
      ratingChangeX:   0,
      ratingChangeO:   0,
      startedAt:       new Date(game.startedAtMs ?? Date.now() - durationSeconds * 1000).toISOString(),
      endedAt:         now,
      createdAt:       now,
    };

    supabaseService.matches.saveMatch(matchData).then((saved) => {
      void refreshAfterMatch(userId);
      const moveRows = history.map((m: MoveHistory, i) => ({
        moveNumber:  i + 1,
        player:      m.by === 'X' ? ('x' as const) : ('o' as const),
        macroRow:    Math.floor(m.sb / 3),
        macroCol:    m.sb % 3,
        microRow:    Math.floor(m.cell / 3),
        microCol:    m.cell % 3,
        // ms since match start (an int4 column — never a wall-clock epoch).
        // Per-move timing isn't tracked, so moves are spread evenly.
        timestampMs: Math.round((durationSeconds * 1000 * (i + 1)) / history.length),
      }));
      supabaseService.matches.saveMatchMoves(saved.id, moveRows).then(() => useAchievementNewsStore.getState().check()).catch((err: unknown) => {
        console.error('[useSaveRelayedOnlineMatch] Failed to persist moves:', err);
      });
    }).catch((err: unknown) => {
      console.error('[useSaveRelayedOnlineMatch] Failed to persist online match:', err);
    });
  }, [gameWinner]);
}
