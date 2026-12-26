import { UNLIMITED, timed } from '@ultimate-tricki/game-core';
import { useNetworkStore } from '../network.store';
import { useGameStore } from '../gameStore';

describe('network.store (server-authoritative state)', () => {
  beforeEach(() => useNetworkStore.getState().reset());

  it('createRoom makes the caller host, with no side yet, with the chosen time control', () => {
    const code = useNetworkStore.getState().createRoom('Ana', 'p1', true, 1200, timed(600, 5));
    const s = useNetworkStore.getState();
    expect(code).toMatch(/^[A-Z2-9]{3}-[A-Z2-9]{3}$/);
    expect(s).toMatchObject({ isHost: true, mySide: null, isPublic: true, timeControl: timed(600, 5), roomCode: code });
    expect(s.players).toHaveLength(1);
  });

  it('setActiveMatch seeds a full clock; clearActiveMatch drops it but keeps wasAuthoritative', () => {
    useNetworkStore.getState().setActiveMatch('m1', timed(300));
    expect(useNetworkStore.getState().clockSync).toMatchObject({ timeRemainingX: 300, timeRemainingO: 300, turn: 'X', moveCount: 0 });
    useNetworkStore.getState().clearActiveMatch();
    const s = useNetworkStore.getState();
    expect(s.activeMatchId).toBeNull();
    expect(s.wasAuthoritative).toBe(true);
  });

  it('applyClockSync overwrites clock values', () => {
    useNetworkStore.getState().applyClockSync({ moveCount: 3, nextTurn: 'O', timeRemainingX: 250, timeRemainingO: 270 });
    expect(useNetworkStore.getState().clockSync).toMatchObject({ moveCount: 3, turn: 'O', timeRemainingX: 250 });
  });

  it('ready is tracked per playerId, not by name', () => {
    useNetworkStore.getState().setPlayers([
      { playerId: 'a', name: 'Player', side: 'X', ready: false, elo: 0, ping: 0, isHost: true },
      { playerId: 'b', name: 'Player', side: 'O', ready: false, elo: 0, ping: 0, isHost: false },
    ]);
    useNetworkStore.getState().setPlayerReady('b', true);
    expect(useNetworkStore.getState().players.map((p) => p.ready)).toEqual([false, true]);
  });
});

describe('gameStore online behaviour', () => {
  beforeEach(() => {
    useNetworkStore.getState().reset();
    useGameStore.getState().resetGame();
  });

  it('startOnlineGame sets mode and clocks', () => {
    useGameStore.getState().startOnlineGame('A', 'B', timed(600));
    expect(useGameStore.getState()).toMatchObject({ mode: 'online', timeX: 600, timeO: 600, timeControl: timed(600) });
  });

  it('applyServerTermination records winner and reason', () => {
    useGameStore.getState().startOnlineGame('A', 'B', timed(300));
    useGameStore.getState().applyServerTermination('O', 'resignation');
    expect(useGameStore.getState()).toMatchObject({ gameWinner: 'O', terminationReason: 'resignation' });
  });

  it('tickTimer in an unsynced online match counts down locally and flags timeout at 0', () => {
    useGameStore.getState().startOnlineGame('A', 'B', timed(1));
    useGameStore.getState().tickTimer();
    expect(useGameStore.getState()).toMatchObject({ timeX: 0, gameWinner: 'O', terminationReason: 'timeout' });
  });

  it('adds the increment to the mover, unless the server runs the clock', () => {
    useGameStore.getState().startOnlineGame('A', 'B', timed(300, 3));
    useGameStore.getState().makeMove(0, 1);
    useGameStore.getState().applyRemoteMove(1, 1);
    expect(useGameStore.getState()).toMatchObject({ timeX: 303, timeO: 303 });

    useGameStore.getState().startOnlineGame('A', 'B', timed(300, 3));
    useNetworkStore.getState().setActiveMatch('m1', timed(300, 3));
    useGameStore.getState().makeMove(0, 1);
    expect(useGameStore.getState()).toMatchObject({ timeX: 300, timeO: 300 });
  });

  it('tickTimer never ends an unlimited game', () => {
    useGameStore.getState().startOnlineGame('A', 'B', UNLIMITED);
    useGameStore.getState().tickTimer();
    expect(useGameStore.getState().gameWinner).toBeNull();
  });
});
