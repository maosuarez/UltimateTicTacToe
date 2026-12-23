// Opens the room of my challenge, or joins the one I accepted. The match then starts by itself.
import { useEffect, useRef } from 'react';
import { timed } from '@ultimate-tricki/game-core';
import type { TimeControl } from '@ultimate-tricki/types';
import { useChallengeStore } from '../stores/challenge.store';
import { useNetworkStore } from '../stores/network.store';

interface Rooms {
  createRoom: (playerName: string, isPublic: boolean, hostElo: number, timeControl: TimeControl, rated: boolean) => string;
  joinRoom: (code: string, playerName: string) => void;
  /** Leaves whatever room there was. */
  leaveRoom: () => void;
}

export function useChallengeRoom(playerName: string | null, rooms: Rooms): void {
  const seconds = useChallengeStore((s) => (s.outgoing?.phase === 'opening' ? s.outgoing.baseSeconds : null));
  const joining = useChallengeStore((s) => s.joining);
  const connected = useNetworkStore((s) => s.status === 'connected' && s.autoStart && s.isHost);
  const playing = useNetworkStore((s) => s.phase === 'playing');
  const roomsRef = useRef(rooms);
  roomsRef.current = rooms;

  useEffect(() => {
    if (seconds === null || playerName === null || useNetworkStore.getState().autoStart) return;
    roomsRef.current.leaveRoom();
    roomsRef.current.createRoom(playerName, false, 0, timed(seconds), true);
    useNetworkStore.getState().setAutoStart(true);
  }, [seconds, playerName]);

  // The friend can answer at once, so the room has to be there first.
  useEffect(() => {
    const { roomCode } = useNetworkStore.getState();
    if (connected && seconds !== null && roomCode !== null) void useChallengeStore.getState().deliver(roomCode);
  }, [connected, seconds]);

  useEffect(() => {
    if (joining === null || playerName === null || useChallengeStore.getState().joining !== joining) return;
    useChallengeStore.getState().joined();
    roomsRef.current.leaveRoom();
    roomsRef.current.joinRoom(joining, playerName);
    useNetworkStore.getState().setAutoStart(true);
  }, [joining, playerName]);

  // Read again: the page left in this same step may have closed a finished match.
  useEffect(() => { if (playing && useNetworkStore.getState().phase === 'playing') useChallengeStore.getState().withdraw(); }, [playing]);
}
