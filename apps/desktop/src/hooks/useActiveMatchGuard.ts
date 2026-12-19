import { useEffect, useState } from 'react';
import { formatTimeControl, reconstructBoardState } from '@ultimate-tricki/game-core';
import type { ScreenName, ActiveMatchSnapshot } from '@ultimate-tricki/types';
import { useMatchStore } from '@/stores/matchStore';
import { useUserStore } from '@/stores/userStore';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { supabaseService } from '@/services/supabase.service';
import { wsService } from '@/services/transport/ws.service';
import { resumedStartMs } from '@/utils/matchDuration';

interface ActiveMatchGuardResult {
  isBlocked: boolean;
  closeBlockedModal: () => void;
}

/**
 * Returns whether navigation to a route requiring no active match is blocked.
 *
 * An "active" match is one where `activeMatch` is set and has no result yet
 * (i.e., the game is still in progress). Matches with a result have ended
 * and should not block new match creation.
 *
 * Usage: call this hook inside a page component that requires no active match
 * (CreatePage, JoinPage). Render `ActiveMatchBlockedModal` when `isBlocked` is true.
 */
export function useActiveMatchGuard(_screen: ScreenName): ActiveMatchGuardResult {
  const activeMatch = useMatchStore((s) => s.activeMatch);
  const [dismissed, setDismissed] = useState(false);

  // A match blocks navigation only when it is in progress (result === null)
  const isActiveInProgress = activeMatch !== null && activeMatch.result === null;
  const isBlocked = isActiveInProgress && !dismissed;

  function closeBlockedModal(): void {
    setDismissed(true);
  }

  return { isBlocked, closeBlockedModal };
}

let resumeCheckedForSession: string | null = null;

/**
 * Rebuilds the board, clock and transport connection from a server-issued
 * active-match snapshot instead of starting an empty game. Shared by the
 * boot-time resume check and by `resumeIfActiveMatchExists` (join/create
 * guards), so both rehydrate stores identically.
 *
 * Reconnects live delivery for the opponent's *next* moves by rejoining the
 * MQTT topic keyed by the match id itself (see useOnlineGame — both sides
 * switch to that topic the moment the match starts), so no ephemeral room
 * code needs to survive the reload.
 */
async function rehydrateFromSnapshot(snapshot: ActiveMatchSnapshot, myUserId: string): Promise<void> {
  const mySide = snapshot.playerXId === myUserId ? 'X' : 'O';
  const opponentUserId = mySide === 'X' ? snapshot.playerOId : snapshot.playerXId;

  const reconstructed = reconstructBoardState(
    snapshot.moves.map((m) => ({ n: m.moveNumber, by: m.player, sb: m.sb, cell: m.cell })),
    snapshot.moves.length - 1
  );

  const gameStore = useGameStore.getState();
  gameStore.startOnlineGame(snapshot.playerXName, snapshot.playerOName, snapshot.timeControl, resumedStartMs(snapshot, Date.now()));
  gameStore.setGame(reconstructed);

  const networkStore = useNetworkStore.getState();
  networkStore.reset();
  networkStore.setMyUserId(myUserId);
  networkStore.setOpponentUserId(opponentUserId);
  networkStore.setMyIsGuest(useUserStore.getState().session?.isAnonymous ?? false);
  useNetworkStore.setState({
    mySide,
    myName: mySide === 'X' ? snapshot.playerXName : snapshot.playerOName,
    myPlayerId: crypto.randomUUID(),
    phase: 'playing',
    rated: snapshot.isRated,
  });
  networkStore.attachActiveMatch(snapshot.id);
  networkStore.applyClockSync({
    moveCount: snapshot.moveCount,
    nextTurn: snapshot.currentTurn,
    timeRemainingX: snapshot.timeRemainingX,
    timeRemainingO: snapshot.timeRemainingO,
    turnElapsedSeconds: snapshot.turnElapsedSeconds,
  });
  // Shows the synced clocks right away instead of full ones until the next tick.
  gameStore.tickTimer();

  useMatchStore.getState().createMatch({
    mode: 'online',
    playerXId: snapshot.playerXId,
    playerXName: snapshot.playerXName,
    playerOId: snapshot.playerOId,
    playerOName: snapshot.playerOName,
    timeControl: formatTimeControl(snapshot.timeControl),
  });

  try {
    await wsService.connect(useNetworkStore.getState().myPlayerId, snapshot.id);
  } catch (err) {
    console.warn('[useActiveMatchGuard] transport reconnect failed:', err);
  }
}

/**
 * Fresh, on-demand check (no per-session dedup, unlike the boot-time
 * `useResumeActiveMatch`): asks Postgres whether this account has a live
 * online match right now and, if so, rehydrates the stores/transport from
 * it. Used to guard the join/create flows against a stale room code left
 * over from a match that already started elsewhere.
 *
 * Returns `false` (without hitting the server) for guests and unauthenticated
 * sessions — there is nothing to check for them.
 */
export async function resumeIfActiveMatchExists(): Promise<boolean> {
  const session = useUserStore.getState().session;
  if (!session) return false;

  let snapshot;
  try {
    snapshot = await supabaseService.matches.getActiveMatch();
  } catch (err) {
    console.warn('[resumeIfActiveMatchExists] getActiveMatch failed:', err);
    return false;
  }
  if (!snapshot) return false;

  await rehydrateFromSnapshot(snapshot, session.userId);
  return true;
}

interface ResumeActiveMatchResult {
  /** True while the one-time boot check is in flight for this session. */
  resuming: boolean;
}

function isResumeInFlight(): boolean {
  const { authChecked, session } = useUserStore.getState();
  if (!authChecked || !session) return false;
  return resumeCheckedForSession !== session.userId;
}

/**
 * Cross-device / reload resume: once per authenticated session, asks Postgres
 * (get_active_match) whether this account has an online match in progress —
 * on any client, not just the one that started it — and, if so, rebuilds the
 * board, clock and transport connection from the server's own record instead
 * of starting an empty game. Call once at app boot (see App.tsx), alongside
 * useCurrentUser.
 *
 * Returns `resuming: true` while this check is in flight so callers (e.g.
 * App.tsx) can hold off rendering anything until the server has confirmed
 * one way or the other — otherwise a stale room code could be joined in the
 * brief window before this resolves.
 */
export function useResumeActiveMatch(navigate: (s: ScreenName) => void): ResumeActiveMatchResult {
  const session = useUserStore((s) => s.session);
  const authChecked = useUserStore((s) => s.authChecked);
  const [resuming, setResuming] = useState(isResumeInFlight);

  useEffect(() => {
    if (!authChecked || !session) {
      setResuming(false);
      return;
    }
    if (resumeCheckedForSession === session.userId) {
      setResuming(false);
      return;
    }
    resumeCheckedForSession = session.userId;
    setResuming(true);

    void (async () => {
      try {
        const snapshot = await supabaseService.matches.getActiveMatch();
        if (snapshot) {
          await rehydrateFromSnapshot(snapshot, session.userId);
          navigate('game');
        }
      } catch (err) {
        console.warn('[useResumeActiveMatch] getActiveMatch failed:', err);
      } finally {
        setResuming(false);
      }
    })();
  }, [authChecked, session, navigate]);

  return { resuming };
}
