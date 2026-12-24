// What happens around a match while its page is mounted: sounds, clock, saving and the result window.
import { useEffect, useRef } from 'react';
import type { ModalName } from '@ultimate-tricki/types';
import { useGameStore } from '@/stores/gameStore';
import { useMatchStore } from '@/stores/matchStore';
import { useNetworkStore } from '@/stores/network.store';
import { playMove, playSubBoardCapture, playWin } from '@/services/audio.service';
import { pythonAgentService } from '@/services/native/python-agent.service';
import { useSaveCompletedMatch } from './useSaveCompletedMatch';
import { useSaveRelayedOnlineMatch } from './useSaveRelayedOnlineMatch';
import { useStoredMatchRefresh } from './useStoredMatchRefresh';

/** A sound per move, another one when it takes a sub-board, and one for the result. */
function useMoveSounds(): void {
  const game = useGameStore((s) => s.game);
  const over = useGameStore((s) => s.gameWinner !== null);
  const moves = game.history.length;
  const seenMoves = useRef(0);
  const seenOver = useRef(over);
  const seenWinners = useRef(game.sb.map((s) => s.winner));
  useEffect(() => {
    const ended = over && !seenOver.current;
    seenOver.current = over;
    if (moves <= seenMoves.current && !ended) return;
    if (ended) playWin();
    else if (game.sb.some((s, i) => s.winner && !seenWinners.current[i])) playSubBoardCapture();
    else playMove();
    seenMoves.current = moves;
    seenWinners.current = game.sb.map((s) => s.winner);
  }, [moves, game.sb, over]);
}

export function useMatchLifecycle(openModal: ((modal: ModalName) => void) | undefined, visible: boolean): void {
  const { game, gameWinner, tickTimer, mode, botSide, playerX, playerO } = useGameStore();
  const agentSessionId = useMatchStore((s) => s.agentSessionId);
  const clearAgentSession = useMatchStore((s) => s.clearAgentSession);
  const mySide = useNetworkStore((s) => s.mySide);
  // The rival's request for a rematch is answered in the result, so it opens again.
  const rivalRematch = useNetworkStore((s) => s.rivalRematch);

  useSaveCompletedMatch(gameWinner);
  useStoredMatchRefresh();
  useMoveSounds();

  // Clean up the Python agent session when a custom_agent game ends
  useEffect(() => {
    if (mode !== 'custom_agent' || gameWinner === null || !agentSessionId) return;
    pythonAgentService.endSession(agentSessionId).catch((err: unknown) => {
      console.error('[useAgentGame] endSession failed:', err);
    });
    clearAgentSession();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameWinner, mode]);

  useSaveRelayedOnlineMatch(gameWinner);

  // Tick the active player's clock — stops when game is over
  useEffect(() => {
    if (gameWinner !== null) return;
    const timer = setInterval(() => tickTimer(), 1000);
    return () => clearInterval(timer);
  }, [game.turn, gameWinner, tickTimer]);

  // Open result modal when the game ends, and again when the screen comes back
  // from the replay of that game (the page stays mounted, hidden, meanwhile).
  useEffect(() => {
    if (gameWinner === null || !visible) return;
    if (gameWinner === 'draw') openModal?.('draw');
    // Evaluated from the local viewer's side.
    else if (mode === 'online') openModal?.(gameWinner === mySide ? 'victory' : 'defeat');
    // The human is the side the bot isn't playing (bot defaults to 'O').
    else if (mode === 'ai' || mode === 'custom_agent') openModal?.(gameWinner === (botSide ?? 'O') ? 'defeat' : 'victory');
    // Local hotseat: the modal announces the winning side, no viewer framing.
    else openModal?.('victory');
    console.log('[Game] Result:', { winner: gameWinner, mode, playerX, playerO, moves: game.history.length });
  }, [gameWinner, openModal, mode, playerX, playerO, game.history.length, mySide, botSide, visible, rivalRematch]);
}
