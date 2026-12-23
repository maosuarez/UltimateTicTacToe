// Finds a match with no questions: joins a public room that waits with the same time,
// or opens one and waits in it. Room lifecycle stays in useOnlineGame.
import { useEffect, useRef, useState } from 'react';
import { startSeconds } from '@ultimate-tricki/game-core';
import type { TimeControl } from '@ultimate-tricki/types';
import { supabaseService, type RoomListing } from '../services/supabase.service';
import { useNetworkStore } from '../stores/network.store';
import { useUserStore } from '../stores/userStore';
import { readMyRating } from './readMyRating';

interface Rooms {
  createRoom: (playerName: string, isPublic: boolean, hostElo: number, timeControl: TimeControl, rated: boolean) => string;
  joinRoom: (code: string, playerName: string) => void;
  reset: () => void;
}

/** Listed rooms whose host turned out to be gone, before the player gets a room of their own. */
const MAX_SILENT_HOSTS = 2;

async function listWaiting(): Promise<RoomListing[]> {
  try {
    return await supabaseService.rooms.listWaiting();
  } catch (err) {
    // Without the list the player still gets a room; the lobby says it if that fails too.
    console.warn('[quick] listWaiting failed:', err);
    return [];
  }
}

/** Searches while `time` and `playerName` are known. True while there is no room to show yet. */
export function useQuickMatch(time: TimeControl | null, playerName: string | null, rooms: Rooms): boolean {
  const roomCode = useNetworkStore((s) => s.roomCode);
  const hostGone = useNetworkStore((s) => s.failure === 'no_host');
  const silent = useRef(new Set<string>());
  const [attempt, setAttempt] = useState(0);
  const roomsRef = useRef(rooms);
  roomsRef.current = rooms;

  useEffect(() => {
    if (time === null || playerName === null) return;
    let cancelled = false;
    void (async () => {
      const me = useUserStore.getState().session?.userId ?? null;
      const waiting = silent.current.size < MAX_SILENT_HOSTS ? await listWaiting() : [];
      const room = waiting.find((r) => r.isPublic && r.baseSeconds === startSeconds(time) && !silent.current.has(r.code) && (me === null || r.hostId !== me));
      if (cancelled) return;
      if (room) {
        roomsRef.current.joinRoom(room.code, playerName);
        return;
      }
      const elo = await readMyRating();
      if (!cancelled) roomsRef.current.createRoom(playerName, true, elo ?? 0, time, true);
    })();
    return () => { cancelled = true; };
  }, [time, playerName, attempt]);

  // The host of a listed room left without closing it: look again, without that room.
  useEffect(() => {
    const code = useNetworkStore.getState().roomCode;
    if (time === null || !hostGone || code === null) return;
    silent.current.add(code);
    roomsRef.current.reset();
    setAttempt((n) => n + 1);
  }, [time, hostGone]);

  return time !== null && (roomCode === null || hostGone);
}
