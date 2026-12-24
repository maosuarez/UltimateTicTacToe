// Goes on with the online match of this account from the server's own record.
import { useEffect, useRef } from 'react';
import { reconstructBoardState } from '@ultimate-tricki/game-core';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';
import { useGameStore } from '../stores/gameStore';
import { useLiveMatchStore } from '../stores/liveMatch.store';
import { useNetworkStore } from '../stores/network.store';
import { useUserStore } from '../stores/userStore';
import { isSupabaseConfigured, newId, supabaseService } from '../services/supabase.service';
import { wsService } from '../services/transport/ws.service';

async function openMatch(match: ActiveMatchSnapshot, myUserId: string): Promise<void> {
  const mySide = match.playerXId === myUserId ? 'X' : 'O';
  const history = match.moves.map((m) => ({ n: m.moveNumber, by: m.player, sb: m.sb, cell: m.cell }));
  const game = useGameStore.getState();
  game.startOnlineGame(match.playerXName, match.playerOName, match.timeControl, Date.now() - (match.elapsedSeconds ?? 0) * 1000);
  game.setGame(reconstructBoardState(history, history.length - 1));

  const network = useNetworkStore.getState();
  network.reset();
  useNetworkStore.setState({
    mySide,
    myUserId,
    opponentUserId: mySide === 'X' ? match.playerOId : match.playerXId,
    myIsGuest: useUserStore.getState().session?.isAnonymous ?? false,
    myName: mySide === 'X' ? match.playerXName : match.playerOName,
    myPlayerId: newId(),
    phase: 'playing',
    rated: match.isRated,
    timeControl: match.timeControl,
  });
  network.attachActiveMatch(match.id);
  network.applyClockSync({
    moveCount: match.moveCount,
    nextTurn: match.currentTurn,
    timeRemainingX: match.timeRemainingX,
    timeRemainingO: match.timeRemainingO,
    turnElapsedSeconds: match.turnElapsedSeconds,
  });
  game.tickTimer();
  useLiveMatchStore.getState().setElsewhere(null);

  try {
    await wsService.connect(useNetworkStore.getState().myPlayerId, match.id);
  } catch (err) {
    // The client keeps trying; the match shows that there is no connection meanwhile.
    console.warn('[resume] transport reconnect failed:', err);
  }
  wsService.send({ type: 'session', userId: myUserId, since: useNetworkStore.getState().playingSince, takeover: true });
}

/** Brings the match here, wherever it was until now. False when there is none any more; throws when the server cannot be asked. */
export async function continueActiveMatch(onOpen: () => void): Promise<boolean> {
  const { session } = useUserStore.getState();
  if (!session || !isSupabaseConfigured()) return false;
  const match = await supabaseService.matches.getActiveMatch();
  if (match === null) {
    useLiveMatchStore.getState().setElsewhere(null);
    return false;
  }
  const opened = openMatch(match, session.userId);
  // The board is ready before the connection is.
  onOpen();
  await opened;
  return true;
}

/** Once per account: a match left open on this phone opens again; one from another device is only offered. */
export function useResumeActiveMatch(onOpen: () => void): void {
  const userId = useUserStore((s) => s.session?.userId ?? null);
  const checkedFor = useRef<string | null>(null);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    if (userId === null || checkedFor.current === userId) return;
    checkedFor.current = userId;
    void (async () => {
      const live = useLiveMatchStore.getState();
      await live.refresh();
      const found = useLiveMatchStore.getState().elsewhere;
      if (found === null || !(await live.wasHere(found.id))) return;
      // The player may have started something meanwhile.
      if (useNetworkStore.getState().roomCode !== null || useGameStore.getState().isActive) return;
      await continueActiveMatch(() => onOpenRef.current()).catch((err: unknown) => console.warn('[resume] failed:', err));
    })();
  }, [userId]);
}
