// Joins the cloud matches and the phone's own into one list with each match once.
// Nothing is deleted: a duplicate is only left out of the list.
import type { Player } from '@ultimate-tricki/types';
import type { RemoteMatch } from '../types/match.types';
import type { LocalMatchRecord } from '../services/storage.service';
import { matchResultText, sideOf, type ResultLabel, type ResultTone } from './matchResultText';

export interface HistoryRow {
  key: string;
  x: string;
  o: string;
  mode: string;
  moves: number;
  at: string;
  /** Code of the result; `resultLabelText` writes it in the language on screen. */
  label: ResultLabel;
  tone: ResultTone;
  /** Null for a draw or an abandoned match. */
  winner: Player | null;
  /** The side of the player on this phone; null in local games and in matches of somebody else. */
  side: Player | null;
}

/** Old records have no cloud id; they count as the same match only when this close in time. */
const SAME_MATCH_WINDOW_MS = 5 * 60 * 1000;

const winnerOf = (r: RemoteMatch['result']): Player | null => (r === 'x_wins' ? 'X' : r === 'o_wins' ? 'O' : null);

const remoteResult = (r: LocalMatchRecord['result']): RemoteMatch['result'] => (r === 'x' ? 'x_wins' : r === 'o' ? 'o_wins' : 'draw');

function sameOldMatch(local: LocalMatchRecord, remote: RemoteMatch): number | null {
  if (local.playerXName !== remote.playerXName || local.playerOName !== remote.playerOName) return null;
  if (remoteResult(local.result) !== remote.result || local.totalMoves !== remote.totalMoves) return null;
  const gap = Math.abs(Date.parse(local.playedAt) - Date.parse(remote.endedAt));
  return gap <= SAME_MATCH_WINDOW_MS ? gap : null;
}

/** Local records that are the same match as a cloud one. When in doubt a record is kept. */
export function hiddenLocalIds(local: LocalMatchRecord[], remote: RemoteMatch[]): Set<string> {
  const hidden = new Set<string>();
  const remoteIds = new Set(remote.map((m) => m.id));
  const taken = new Set<string>();
  const old = local.filter((l) => {
    if (l.cloudId === undefined) return true;
    if (remoteIds.has(l.cloudId)) hidden.add(l.id);
    return false;
  });
  // Each cloud match absorbs at most one old record: the closest in time.
  for (const m of remote) {
    if (local.some((l) => l.cloudId === m.id)) continue;
    let best: { id: string; gap: number } | null = null;
    for (const l of old) {
      if (hidden.has(l.id) || taken.has(l.id)) continue;
      const gap = sameOldMatch(l, m);
      if (gap !== null && (best === null || gap < best.gap)) best = { id: l.id, gap };
    }
    if (best) { hidden.add(best.id); taken.add(best.id); }
  }
  return hidden;
}

export function buildHistoryRows(remote: RemoteMatch[] | null, local: LocalMatchRecord[] | null, viewerId: string | null): HistoryRow[] {
  const cloud = remote ?? [];
  const phone = local ?? [];
  const hidden = hiddenLocalIds(phone, cloud);
  const rows: HistoryRow[] = [
    // Names stay as stored; the screen translates built-in AI difficulties.
    ...cloud.map((m): HistoryRow => {
      const side = m.mode === 'local' ? null : sideOf(viewerId, m.playerXId, m.playerOId);
      return {
        key: m.id, x: m.playerXName, o: m.playerOName, mode: m.mode, moves: m.totalMoves, at: m.endedAt, winner: winnerOf(m.result), side,
        ...matchResultText({ result: m.result, mode: m.mode, side, nameX: m.playerXName, nameO: m.playerOName }),
      };
    }),
    ...phone.filter((m) => !hidden.has(m.id)).map((m): HistoryRow => {
      const mode = m.mode ?? 'local';
      const result = remoteResult(m.result);
      // Another account's match (or a guest's) on this phone is never the viewer's own.
      const side = mode !== 'local' && m.ownerId !== undefined && m.ownerId === viewerId ? m.mySide ?? null : null;
      return {
        key: `l-${m.id}`, x: m.playerXName, o: m.playerOName, mode, moves: m.totalMoves, at: m.playedAt, winner: winnerOf(result), side,
        ...matchResultText({ result, mode, side, nameX: m.playerXName, nameO: m.playerOName }),
      };
    }),
  ];
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}
