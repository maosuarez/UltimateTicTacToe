'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/stores/gameStore';
import { useAuthSession } from '@/hooks/useAuthSession';
import { supabaseService, isSupabaseConfigured } from '@/services/supabase.service';
import { Board } from '@/components/game/Board';
import { Mark } from '@/components/game/Mark';

export default function LocalPlayPage() {
  const { session } = useAuthSession();
  const { game, playerX, playerO, gameWinner, isActive, startLocalGame, makeMove, resetGame } = useGameStore();
  const [nameX, setNameX] = useState('Player X');
  const [nameO, setNameO] = useState('Player O');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const handleStart = (): void => {
    startLocalGame(nameX.trim() || 'Player X', nameO.trim() || 'Player O');
    setSaveState('idle');
  };

  const handleSaveMatch = async (): Promise<void> => {
    if (!session || gameWinner === null) return;
    setSaveState('saving');
    try {
      await supabaseService.matches.saveMatch({
        id: crypto.randomUUID(),
        mode: 'local',
        playerXId: session.userId,
        playerOId: null,
        playerXName: playerX,
        playerOName: playerO,
        result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x_wins' : 'o_wins',
        totalMoves: game.history.length,
        durationSeconds: 0,
        startedAt: useGameStore.getState().startedAt ?? new Date().toISOString(),
        endedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });
      setSaveState('saved');
    } catch (err) {
      console.error('[matches] saveMatch failed:', err);
      setSaveState('error');
    }
  };

  if (!isActive) {
    return (
      <main className="page">
        <h1 className="t-h1">Local PvP</h1>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 320 }}>
          <label className="t-cap" htmlFor="nameX">Player X name</label>
          <input id="nameX" className="input" value={nameX} onChange={(e) => setNameX(e.target.value)} />
          <label className="t-cap" htmlFor="nameO">Player O name</label>
          <input id="nameO" className="input" value={nameO} onChange={(e) => setNameO(e.target.value)} />
          <button className="btn" onClick={handleStart}>Start game</button>
          <Link href="/" className="t-body" style={{ textAlign: 'center', color: 'var(--text-2)' }}>
            &larr; Back to home
          </Link>
        </div>
      </main>
    );
  }

  const statusText =
    gameWinner === 'draw'
      ? "It's a draw!"
      : gameWinner === 'X'
      ? `${playerX} wins!`
      : gameWinner === 'O'
      ? `${playerO} wins!`
      : `${game.turn === 'X' ? playerX : playerO}'s turn`;

  return (
    <main className="page">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {gameWinner === null && <Mark player={game.turn} size={24} />}
        <span className="t-h2">{statusText}</span>
      </div>

      <Board game={game} canInteract={gameWinner === null} onMove={makeMove} />

      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <button className="btn secondary" onClick={resetGame}>New game</button>
        <Link href="/" className="t-body" style={{ color: 'var(--text-2)' }}>
          &larr; Home
        </Link>
      </div>

      {gameWinner !== null && (
        <div style={{ textAlign: 'center' }}>
          {session ? (
            <button className="btn" onClick={handleSaveMatch} disabled={saveState === 'saving' || saveState === 'saved'}>
              {saveState === 'saved' ? 'Saved to match history' : saveState === 'saving' ? 'Saving…' : 'Save to match history'}
            </button>
          ) : isSupabaseConfigured() ? (
            <p className="t-cap">
              <Link href="/account">Sign in</Link> to save this match to your history.
            </p>
          ) : (
            <p className="t-cap">Match history requires Supabase to be configured (see .env.example).</p>
          )}
          {saveState === 'error' && <p className="t-cap" style={{ color: 'var(--red)' }}>Could not save match.</p>}
        </div>
      )}
    </main>
  );
}
