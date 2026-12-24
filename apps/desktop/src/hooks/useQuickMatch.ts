// Finds a rival with no questions: joins a public room that waits with the same time,
// or opens one and waits in it. Room lifecycle stays in useOnlineGame.
import { useEffect, useRef } from 'react';
import { startSeconds } from '@ultimate-tricki/game-core';
import type { TimeControl } from '@ultimate-tricki/types';
import type { RoomListing } from '@/types/api.types';
import { supabaseService } from '@/services/supabase.service';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';

interface Rooms {
  createRoom: (playerName: string, isPublic: boolean, hostElo: number, timeControl: TimeControl) => string;
  joinRoom: (code: string, playerName: string) => void;
  reset: () => void;
}

interface Search {
  time: TimeControl;
  playerName: string;
  /** Listed rooms whose host turned out to be gone. */
  silent: Set<string>;
  /** The room this search ended in. */
  code: string | null;
}

/** Rooms with nobody inside that are tried before the player gets one of their own. */
const MAX_SILENT_HOSTS = 2;

async function findRoom({ time, silent }: Search): Promise<RoomListing | undefined> {
  if (silent.size >= MAX_SILENT_HOSTS) return undefined;
  const me = useUserStore.getState().session?.userId ?? null;
  try {
    const rooms = await supabaseService.rooms.listWaiting();
    return rooms.find((r) => r.isPublic && r.baseSeconds === startSeconds(time) && !silent.has(r.code) && (me === null || r.hostId !== me));
  } catch (err) {
    // Without the list the player still gets a room; the lobby says it if that fails too.
    console.warn('[quick] listWaiting failed:', err);
    return undefined;
  }
}

/** Resolves to true once there is a room to show in the lobby; false when `stillWanted` said no meanwhile. */
export type StartQuickMatch = (time: TimeControl, playerName: string, stillWanted: () => boolean) => Promise<boolean>;

export function useQuickMatch(rooms: Rooms): StartQuickMatch {
  const search = useRef<Search | null>(null);
  const roomsRef = useRef(rooms);
  roomsRef.current = rooms;
  const hostGone = useNetworkStore((s) => s.failure === 'no_host');

  const enter = (current: Search, room: RoomListing | undefined): void => {
    if (room) {
      current.code = room.code;
      roomsRef.current.joinRoom(room.code, current.playerName);
    } else {
      current.code = roomsRef.current.createRoom(current.playerName, true, useUserStore.getState().profile?.rating ?? 0, current.time);
    }
  };

  // The host of a listed room left without closing it: look again, without that room.
  useEffect(() => {
    const current = search.current;
    const code = useNetworkStore.getState().roomCode;
    if (!hostGone || current === null || code === null || current.code !== code) return;
    current.silent.add(code);
    void findRoom(current).then((room) => {
      const { roomCode, failure } = useNetworkStore.getState();
      // The player left, or went on by their own means.
      if (search.current !== current || roomCode !== code || failure !== 'no_host') return;
      roomsRef.current.reset();
      enter(current, room);
    });
  }, [hostGone]);

  return async (time, playerName, stillWanted) => {
    const current: Search = { time, playerName, silent: new Set(), code: null };
    search.current = current;
    const room = await findRoom(current);
    if (search.current !== current || !stillWanted()) return false;
    enter(current, room);
    return true;
  };
}
