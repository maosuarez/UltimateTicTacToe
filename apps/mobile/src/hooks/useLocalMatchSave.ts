// Saves a finished local game or game against a bot by itself, once. A signed-in account saves to the cloud
// (like web and desktop: no rating change, and only 'ai' games count in the stats); guests, anonymous
// sessions and unconfigured builds save on the phone. The match keeps one id for
// the whole game, so a retry after a lost answer never stores it twice.
import { useEffect, useRef, useState } from 'react';
import type { MoveHistory } from '@ultimate-tricki/types';
import { useAchievementNewsStore } from '../stores/achievementNews.store';
import { useGameStore } from '../stores/gameStore';
import { useUserStore } from '../stores/userStore';
import { supabaseService, isSupabaseConfigured } from '../services/supabase.service';
import { storageService } from '../services/storage.service';
import { errorKeyOf, type ErrorKey } from '../utils/errorMessage';
import { matchSeconds } from '../utils/matchSummary';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';
export type SaveTarget = 'account' | 'device';

export interface LocalSave {
  /** Where it is saved. */
  target: SaveTarget;
  status: SaveStatus;
  /** Where the match ended up once saved. */
  savedTo: SaveTarget | null;
  /** i18n key of the reason of the last failure. */
  error: ErrorKey | null;
  save: () => Promise<void>;
  /** After a cloud failure: keep the match on the phone instead. */
  saveOnDevice: () => Promise<void>;
}

// Postgres unique violation: this very id is already stored, so an earlier answer was lost.
const isAlreadyStored = (err: unknown): boolean => typeof err === 'object' && err !== null && (err as { code?: unknown }).code === '23505';

/** Runs an insert that may have succeeded before: rows already there count as stored. */
async function storeOnce(insert: () => Promise<unknown>): Promise<void> {
  try { await insert(); } catch (err) { if (!isAlreadyStored(err)) throw err; }
}

/** Move log for replays on web and desktop. Moves have no own time, so they are spread evenly. */
function moveRows(history: MoveHistory[], seconds: number): Parameters<typeof supabaseService.matches.saveMatchMoves>[1] {
  return history.map((m, i) => ({
    moveNumber: i + 1, player: m.by === 'X' ? 'x' : 'o',
    macroRow: Math.floor(m.sb / 3), macroCol: m.sb % 3, microRow: Math.floor(m.cell / 3), microCol: m.cell % 3,
    timestampMs: Math.round((seconds * 1000 * (i + 1)) / history.length),
  }));
}

interface Outcome { key: string | null; status: SaveStatus; savedTo: SaveTarget | null; error: ErrorKey | null }
const IDLE: Outcome = { key: null, status: 'idle', savedTo: null, error: null };

/** `matchId` is the game's id (null before it ends); `endedAtMs` is when it ended. */
export function useLocalMatchSave(matchId: string | null, endedAtMs: number | null): LocalSave {
  const session = useUserStore((s) => s.session);
  const [outcome, setOutcome] = useState<Outcome>(IDLE);
  // The game being saved: the next one can end before the answer comes.
  const busy = useRef<string | null>(null);
  const toCloud = !!session && !session.isAnonymous && isSupabaseConfigured();
  // A result of a previous game never carries over to this one.
  const current = outcome.key === matchId ? outcome : IDLE;

  const run = async (cloud: boolean): Promise<void> => {
    const { gameWinner, playerX, playerO, game, startedAt, botSide, mode: gameMode } = useGameStore.getState();
    const mode = gameMode === 'ai' ? 'ai' : 'local';
    // On a shared phone the account is X; against a bot, the side the bot does not play.
    const mySide = botSide === 'X' ? 'O' : 'X';
    if (matchId === null || busy.current === matchId || endedAtMs === null || gameWinner === null) return;
    busy.current = matchId;
    const settle = (o: Outcome): void => setOutcome((now) => (now.key === matchId ? o : now));
    setOutcome({ key: matchId, status: 'saving', savedTo: null, error: null });
    const endedAt = new Date(endedAtMs).toISOString();
    try {
      if (cloud && session) {
        const durationSeconds = matchSeconds(startedAt, endedAtMs);
        await storeOnce(() => supabaseService.matches.saveMatch({
          id: matchId, mode, playerXId: mySide === 'X' ? session.userId : null, playerOId: mySide === 'O' ? session.userId : null, playerXName: playerX, playerOName: playerO,
          result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x_wins' : 'o_wins',
          totalMoves: game.history.length, durationSeconds,
          startedAt: startedAt ?? endedAt, endedAt, createdAt: endedAt,
        }));
        await storeOnce(() => supabaseService.matches.saveMatchMoves(matchId, moveRows(game.history, durationSeconds)));
        void useAchievementNewsStore.getState().check();
      } else {
        await storageService.appendMatchHistory({
          id: matchId, playerXName: playerX, playerOName: playerO, result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x' : 'o',
          totalMoves: game.history.length, playedAt: endedAt, mode, ownerId: session?.userId ?? null,
          // Two players on one phone have no "my side".
          ...(mode === 'ai' ? { mySide } : {}),
          // The cloud may have stored it before the answer was lost; History then lists it once.
          ...(toCloud ? { cloudId: matchId } : {}),
        });
      }
      settle({ key: matchId, status: 'saved', savedTo: cloud ? 'account' : 'device', error: null });
    } catch (err) {
      console.error('[matches] save failed:', err);
      settle({ key: matchId, status: 'failed', savedTo: null, error: errorKeyOf(err) });
    } finally {
      if (busy.current === matchId) busy.current = null;
    }
  };

  useEffect(() => {
    if (matchId !== null) void run(toCloud);
    // Once per game: what happens later is up to the player.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  return {
    target: toCloud ? 'account' : 'device',
    status: current.status,
    savedTo: current.savedTo,
    error: current.error,
    save: () => run(toCloud),
    saveOnDevice: () => run(false),
  };
}
