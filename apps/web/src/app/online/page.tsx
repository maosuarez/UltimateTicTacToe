'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { Board } from '@/components/game/Board';
import { Mark } from '@/components/game/Mark';

export default function OnlinePlayPage() {
  const [playerName, setPlayerName] = useState('Player');
  const [joinCode, setJoinCode] = useState('');
  const [started, setStarted] = useState(false);

  const { status, roomCode, mySide, players, phase } = useNetworkStore();
  const { game, playerX, playerO, gameWinner, makeMove } = useGameStore();
  const { createRoom, joinRoom, sendMove, cleanupRoom, reset } = useOnlineGame(() => setStarted(true));

  const handleLeave = (): void => {
    cleanupRoom();
    reset();
    setStarted(false);
  };

  if (phase === 'playing' && started) {
    const statusText =
      gameWinner === 'draw'
        ? "It's a draw!"
        : gameWinner === 'X'
        ? `${playerX} wins!`
        : gameWinner === 'O'
        ? `${playerO} wins!`
        : game.turn === mySide
        ? 'Your turn'
        : "Opponent's turn";

    return (
      <main className="page">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {gameWinner === null && <Mark player={game.turn} size={24} />}
          <span className="t-h2">{statusText}</span>
        </div>

        <Board
          game={game}
          canInteract={gameWinner === null && game.turn === mySide}
          onMove={(sb, cell) => {
            makeMove(sb, cell);
            sendMove(sb, cell);
          }}
        />

        <button className="btn secondary" onClick={handleLeave}>Leave room</button>
      </main>
    );
  }

  if (roomCode) {
    return (
      <main className="page">
        <h1 className="t-h1">Room {roomCode}</h1>
        <p className="t-body">Status: {status}</p>
        <p className="t-cap">Share this code with your opponent so they can join.</p>
        <ul className="t-body">
          {players.map((p) => (
            <li key={p.name}>{p.name} ({p.side ?? '?'}){p.isHost ? ' — host' : ''}</li>
          ))}
        </ul>
        {players.length < 2 && <p className="t-cap">Waiting for an opponent to join…</p>}
        <button className="btn secondary" onClick={handleLeave}>Cancel</button>
      </main>
    );
  }

  return (
    <main className="page">
      <h1 className="t-h1">Online Multiplayer</h1>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 320 }}>
        <label className="t-cap" htmlFor="playerName">Your name</label>
        <input id="playerName" className="input" value={playerName} onChange={(e) => setPlayerName(e.target.value)} />

        <button className="btn" onClick={() => createRoom(playerName.trim() || 'Player')}>Create room</button>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            placeholder="Room code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            style={{ flex: 1 }}
          />
          <button className="btn secondary" onClick={() => joinRoom(joinCode.trim(), playerName.trim() || 'Player')} disabled={!joinCode.trim()}>
            Join
          </button>
        </div>

        <p className="t-cap">
          Requires NEXT_PUBLIC_WS_HOST to be configured (see .env.example) — the same Web PubSub
          connection string used by the desktop app.
        </p>

        <Link href="/" className="t-body" style={{ textAlign: 'center', color: 'var(--text-2)' }}>&larr; Home</Link>
      </div>
    </main>
  );
}
