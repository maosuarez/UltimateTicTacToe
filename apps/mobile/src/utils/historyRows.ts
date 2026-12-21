// Joins the cloud matches and the phone's own into one list with each match once.
// Nothing is deleted: a duplicate is only left out of the list.
import { canonicalBotName } from '@ultimate-tricki/game-core';
import type { RemoteMatch } from '../types/match.types';
import type { LocalMatchRecord } from '../services/storage.service';
import { matchResultText, sideOf, type ResultTone } from './matchResultText';

export interface HistoryRow {
  key: string;
  x: string;
  o: string;
  mode: string;
  moves: number;
  at: string;
  label: string;
  tone: ResultTone;
}

/** Old records have no cloud id; they count as the same match only when this close in time. */
const SAME_MATCH_WINDOW_MS = 5 * 60 * 1000;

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
    // Built-in AI opponents are stored as "Flattie (Easy)"; rows older builds wrote in Spanish show the same way.
    ...cloud.map((m): HistoryRow => ({
      key: m.id, x: canonicalBotName(m.playerXName), o: canonicalBotName(m.playerOName), mode: m.mode, moves: m.totalMoves, at: m.endedAt,
      ...matchResultText({ result: m.result, mode: m.mode, side: sideOf(viewerId, m.playerXId, m.playerOId), nameX: canonicalBotName(m.playerXName), nameO: canonicalBotName(m.playerOName) }),
    })),
    ...phone.filter((m) => !hidden.has(m.id)).map((m): HistoryRow => ({
      key: `l-${m.id}`, x: m.playerXName, o: m.playerOName, mode: m.mode ?? 'local', moves: m.totalMoves, at: m.playedAt,
      ...matchResultText({
        result: remoteResult(m.result),
        mode: m.mode ?? 'local',
        // Another account's match (or a guest's) on this phone is never the viewer's own.
        side: m.mode === 'online' && m.ownerId !== undefined && m.ownerId === viewerId ? m.mySide ?? null : null,
        nameX: m.playerXName,
        nameO: m.playerOName,
      }),
    })),
  ];
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}
