'use client';

// Ported from apps/desktop/src/pages/GamePage.tsx (ViewGame) — same idle
// "No Active Game" empty state and 3-column active-match layout (player
// cards, connection/meta panel, board, move history / events tabs). Adapted
// for web: no AI/bot side (web has no AI opponent, see the ai-engine spec's
// desktop-only non-goal) and online interactivity goes through
// useOnlineGame/useNetworkStore instead of desktop's network.store IPC glue.

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon, Avatar, ProgressBar } from '@/components/ui';
import { Board } from '@/components/game/Board';
import { MetaBoard } from '@/components/game/MetaBoard';
import { ResultModal, type ResultKind } from '@/components/game/ResultModal';
import { useGameStore } from '@/stores/gameStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { useAuthSession } from '@/hooks/useAuthSession';
import { supabaseService, isSupabaseConfigured } from '@/services/supabase.service';
import { formatClock } from '@ultimate-tricki/game-core';
import type { MoveHistory } from '@ultimate-tricki/types';

interface PlayerCardProps {
  name: string;
  color: string;
  side: 'X' | 'O';
  timeLabel: string;
  active: boolean;
  captures: number;
  isYou?: boolean;
}

interface MovePair {
  n: number;
  X: MoveHistory | null;
  O: MoveHistory | null;
}

function PlayerCard({ name, color, side, timeLabel, active, captures, isYou }: PlayerCardProps): React.ReactElement {
  return (
    <div className="card" style={{
      padding: 12,
      border: active ? `1px solid ${color}` : '1px solid var(--border)',
      position: 'relative',
    }}>
      <div className="row" style={{ gap: 10 }}>
        <Avatar name={name} size={40} square status="online"
          gradient={side === 'X'
            ? 'linear-gradient(140deg,var(--blue),color-mix(in srgb, var(--blue) 75%, black))'
            : 'linear-gradient(140deg,var(--red),color-mix(in srgb, var(--red) 75%, black))'} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{name}</span>
            {isYou && <span className="chip" style={{ padding: '1px 6px', fontSize: 9 }}>YOU</span>}
          </div>
          <div className="t-cap t-mono">Side {side}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="t-mono" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-.01em', color: active ? color : 'var(--text-2)' }}>
            {timeLabel}
          </div>
          <div className="t-cap" style={{ textAlign: 'right' }}>{captures} boards</div>
        </div>
      </div>
      {active && (
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: color, borderRadius: '3px 0 0 3px' }} />
      )}
    </div>
  );
}

function pairMoves(history: MoveHistory[]): MovePair[] {
  const pairs: MovePair[] = [];
  let i = 0;
  let n = Math.floor((history[0]?.n ?? 1) / 2);
  while (i < history.length) {
    const x = history[i].by === 'X' ? history[i] : null;
    let o: MoveHistory | null = null;
    if (x) {
      i++;
      if (history[i] && history[i].by === 'O') { o = history[i]; i++; }
    } else {
      o = history[i]; i++;
    }
    n++;
    pairs.push({ n, X: x, O: o });
  }
  return pairs.slice(-12);
}

function moveStr(m: MoveHistory): string {
  const sbLabels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
  return `${sbLabels[m.sb]}${m.cell + 1}`;
}

const IDLE_KEYFRAMES = `
  @keyframes idle-float { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-6px); } }
  @keyframes line-draw { to { stroke-dashoffset: 0; } }
  @keyframes cell-appear { 0% { opacity: 0; transform: scale(0.4); } 60% { opacity: 1; transform: scale(1.15); } 100% { opacity: 1; transform: scale(1); } }
  @media (prefers-reduced-motion: reduce) { .idle-board-wrap * { animation: none !important; } }
`;

const LINE_LEN = 86;
const LINE_DUR = 0.55;
const LINE_STAGGER = 0.18;

function IdleCard(): React.ReactElement {
  const router = useRouter();
  return (
    <div className="fade-in game-grid" style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}>
      <style dangerouslySetInnerHTML={{ __html: IDLE_KEYFRAMES }} />
      <div className="game-panel-left" />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
        <div className="card" style={{ padding: '44px 40px 40px', textAlign: 'center', maxWidth: 420 }}>
          <div
            className="idle-board-wrap"
            style={{ display: 'inline-block', marginBottom: 24, animation: 'idle-float 3.6s ease-in-out infinite', animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.4}s` }}
          >
            <svg width={96} height={96} viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <line x1={32} y1={4} x2={32} y2={92} stroke="var(--border-hi)" strokeWidth={1.5} strokeLinecap="round"
                strokeDasharray={LINE_LEN} strokeDashoffset={LINE_LEN}
                style={{ animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`, animationDelay: `${LINE_STAGGER * 0}s` }} />
              <line x1={64} y1={4} x2={64} y2={92} stroke="var(--border-hi)" strokeWidth={1.5} strokeLinecap="round"
                strokeDasharray={LINE_LEN} strokeDashoffset={LINE_LEN}
                style={{ animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`, animationDelay: `${LINE_STAGGER * 1}s` }} />
              <line x1={4} y1={32} x2={92} y2={32} stroke="var(--border-hi)" strokeWidth={1.5} strokeLinecap="round"
                strokeDasharray={LINE_LEN} strokeDashoffset={LINE_LEN}
                style={{ animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`, animationDelay: `${LINE_STAGGER * 2}s` }} />
              <line x1={4} y1={64} x2={92} y2={64} stroke="var(--border-hi)" strokeWidth={1.5} strokeLinecap="round"
                strokeDasharray={LINE_LEN} strokeDashoffset={LINE_LEN}
                style={{ animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`, animationDelay: `${LINE_STAGGER * 3}s` }} />
              <g style={{ opacity: 0, transformOrigin: '16px 16px', animation: 'cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards', animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.05}s` }}>
                <line x1={9} y1={9} x2={23} y2={23} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
                <line x1={23} y1={9} x2={9} y2={23} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
              </g>
              <circle cx={48} cy={48} r={9} stroke="var(--red)" strokeWidth={2.2} fill="none"
                style={{ opacity: 0, transformOrigin: '48px 48px', animation: 'cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards', animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.2}s` }} />
              <g style={{ opacity: 0, transformOrigin: '80px 80px', animation: 'cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards', animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.35}s` }}>
                <line x1={73} y1={73} x2={87} y2={87} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
                <line x1={87} y1={73} x2={73} y2={87} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
              </g>
            </svg>
          </div>
          <div className="t-h2" style={{ marginBottom: 8 }}>No Active Game</div>
          <div className="t-cap" style={{ marginBottom: 24 }}>
            Create a new game or join an existing room to start playing.
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="btn primary" onClick={() => router.push('/create')}>Create Game</button>
            <button className="btn ghost" onClick={() => router.push('/join')}>Join Game</button>
          </div>
        </div>
      </div>
      <div className="game-panel-right" />
    </div>
  );
}

export default function PlayPage(): React.ReactElement {
  const router = useRouter();
  const { session } = useAuthSession();
  const { showCoordinates, highlightLastMove } = useSettingsStore();
  const { game, playerX, playerO, gameWinner, terminationReason, isActive, mode, timeX, timeO, timeControl, startedAt, makeMove, tickTimer, resetGame } = useGameStore();
  const { mySide, status: netStatus, chatItems, wasAuthoritative } = useNetworkStore();
  const { sendMove, sendResign, sendChat, cleanupRoom, reset: resetOnline } = useOnlineGame(() => {});

  const [activeTab, setActiveTab] = useState<'Events' | 'Moves'>('Moves');
  const [showResign, setShowResign] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [resultDismissed, setResultDismissed] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (gameWinner !== null) return;
    const t = setInterval(() => tickTimer(), 1000);
    return () => clearInterval(t);
  }, [game.turn, gameWinner, tickTimer]);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [chatItems]);

  useEffect(() => {
    setSaveState('idle');
  }, [startedAt]);

  useEffect(() => {
    setResultDismissed(false);
  }, [startedAt]);

  // Leaving /play after the match ended (sidebar link, result modal Home, ...)
  // tears it down, so the sidebar returns to Create/Join instead of a stale Play.
  // cleanupRoom/resetOnline only read store state, so the mount-time closures are safe.
  useEffect(() => () => {
    const { gameWinner: endedWith, mode: endedMode, resetGame: reset } = useGameStore.getState();
    if (endedWith === null) return;
    if (endedMode === 'online') {
      cleanupRoom();
      resetOnline();
    }
    reset();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isActive) {
    return <IdleCard />;
  }

  const handleResignConfirm = (): void => {
    if (mode === 'online') {
      // Sends resign_online_match (or resolves locally for a non-authoritative
      // match) and sets gameWinner — the result panel below shows the real
      // outcome, same as a grid win, instead of leaving silently.
      sendResign();
      setShowResign(false);
      return;
    }
    resetGame();
    setShowResign(false);
    router.push('/');
  };

  // The finished match is torn down when this page unmounts (see effect above).
  const handleGoHome = (): void => {
    router.push('/');
  };

  const handleSaveMatch = async (): Promise<void> => {
    if (!session || gameWinner === null) return;
    setSaveState('saving');
    // Snapshot now — the store may reset while the saves are in flight.
    const historySnapshot: MoveHistory[] = [...game.history];
    const startedAtMs = Date.parse(useGameStore.getState().startedAt ?? '') || Date.now();
    const elapsedMs = Math.max(0, Date.now() - startedAtMs);
    try {
      const saved = await supabaseService.matches.saveMatch({
        id: crypto.randomUUID(),
        mode,
        playerXId: session.userId,
        playerOId: null,
        playerXName: playerX,
        playerOName: playerO,
        result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x_wins' : 'o_wins',
        totalMoves: historySnapshot.length,
        durationSeconds: 0,
        startedAt: useGameStore.getState().startedAt ?? new Date().toISOString(),
        endedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });
      // Move log for replays. timestamp_ms is ms since match start (int4);
      // per-move timing isn't tracked, so moves are spread evenly.
      await supabaseService.matches.saveMatchMoves(saved.id, historySnapshot.map((m, i) => ({
        moveNumber: i + 1,
        player: m.by === 'X' ? 'x' : 'o',
        macroRow: Math.floor(m.sb / 3),
        macroCol: m.sb % 3,
        microRow: Math.floor(m.cell / 3),
        microCol: m.cell % 3,
        timestampMs: Math.round((elapsedMs * (i + 1)) / historySnapshot.length),
      })));
      setSaveState('saved');
      // The match insert trigger has updated stats/rating — re-fetch profile,
      // recent matches, and ranking everywhere useCurrentUser is mounted.
      useUserStore.getState().invalidateProfile();
    } catch (err) {
      console.error('[matches] saveMatch failed:', err);
      setSaveState('error');
    }
  };

  const canInteract = gameWinner === null && (mode !== 'online' || game.turn === mySide);
  const captureX = game.sb.filter((s) => s.winner === 'X').length;
  const captureO = game.sb.filter((s) => s.winner === 'O').length;
  const captureOpen = game.sb.filter((s) => !s.winner).length;
  // Online is judged from the viewer's side; local hotseat announces the winning side.
  const resultKind: ResultKind = gameWinner === 'draw'
    ? 'draw'
    : mode === 'online' && gameWinner !== mySide ? 'defeat' : 'victory';

  const handleSendChat = (): void => {
    const text = chatInput.trim();
    if (!text) return;
    sendChat(text);
    setChatInput('');
  };

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      {/* The dialogs stay out of the grid, whose panels can be hidden in narrow windows. */}
      {showResign && (
        <div
          className="match-dialog"
          style={{ backdropFilter: 'blur(4px)' }}
          onClick={() => setShowResign(false)}
        >
          <div
            style={{ width: 320, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239,68,68,0.15)', display: 'grid', placeItems: 'center', color: 'var(--red)', fontSize: 26 }}>
              🏳️
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>Resign Match?</div>
              <div className="t-cap" style={{ marginTop: 6 }}>
                {mode === 'online'
                  ? 'This counts as an immediate defeat by resignation for both players.'
                  : 'The match will end without rating penalty.'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, width: '100%' }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => setShowResign(false)}>Cancel</button>
              <button className="btn danger" style={{ flex: 1 }} onClick={handleResignConfirm}>Resign</button>
            </div>
          </div>
        </div>
      )}

      {gameWinner !== null && !resultDismissed && (
        <ResultModal
          kind={resultKind}
          winner={gameWinner}
          terminationReason={terminationReason}
          playerX={playerX}
          playerO={playerO}
          xCaptures={captureX}
          oCaptures={captureO}
          movesCount={game.history.length}
          timeX={timeX}
          timeO={timeO}
          timeControl={timeControl}
          mode={mode}
          onClose={() => setResultDismissed(true)}
          onNavigateHome={handleGoHome}
          blueColor="var(--blue)"
          redColor="var(--red)"
          extraActions={
            mode === 'online' && wasAuthoritative ? (
              // Authoritative online matches are archived server-side the
              // instant they end (see _finish_active_match) — no
              // client-triggered save needed. A non-authoritative (guest
              // opponent) online match still falls through to the manual
              // save button below.
              <span className="t-cap">Saved automatically</span>
            ) : session ? (
              <button className="btn sm" onClick={() => void handleSaveMatch()} disabled={saveState === 'saving' || saveState === 'saved'}>
                {saveState === 'saved' ? 'Saved' : saveState === 'saving' ? 'Saving…' : 'Save match'}
              </button>
            ) : isSupabaseConfigured() ? (
              <span className="t-cap">Sign in to save this match.</span>
            ) : null
          }
        />
      )}

      <div className="fade-in game-grid" style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}>
        {/* LEFT PANEL */}
        <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
          <div className="card" style={{ padding: 14 }}>
            <div className="row" style={{ marginBottom: 10 }}>
              <span className="chip blue">
                <Icon name={mode === 'online' ? 'globe' : 'bolt'} size={11} />
                {mode === 'online' ? 'Online' : 'Local'}
              </span>
              <div className="spacer" />
              <span className="t-cap t-mono">{mode === 'online' ? 'ONLINE' : 'LOCAL'}</span>
            </div>
            <div className="t-tag" style={{ marginBottom: 4 }}>Mode</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{playerX} vs {playerO}</div>
          </div>

          <PlayerCard name={playerO} color="var(--red)" side="O" timeLabel={formatClock(timeO, timeControl)} active={game.turn === 'O'} captures={captureO} isYou={mode === 'online' && mySide === 'O'} />
          <PlayerCard name={playerX} color="var(--blue)" side="X" timeLabel={formatClock(timeX, timeControl)} active={game.turn === 'X'} captures={captureX} isYou={mode !== 'online' || mySide === 'X'} />

          <div className="card" style={{ padding: 12 }}>
            <div className="row" style={{ marginBottom: 8 }}>
              <Icon name="wifi" size={14} style={{ color: mode === 'online' && netStatus !== 'connected' ? 'var(--amber)' : 'var(--green)' }} />
              <span style={{ fontSize: 12, fontWeight: 600 }}>{mode === 'online' ? (netStatus === 'connected' ? 'Online match' : 'Connecting…') : 'Local mode'}</span>
              <div className="spacer" />
              <span className="t-cap t-mono">{mode === 'online' ? 'live' : '0 ms'}</span>
            </div>
            <div className="row">
              <span className="t-cap">{mode === 'online' ? 'Peer-to-peer room' : 'Zero latency'}</span><div className="spacer" />
              <span className="t-cap t-mono">{mode === 'online' ? 'online match' : 'local match'}</span>
            </div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div className="t-tag" style={{ marginBottom: 10 }}>Overview</div>
            <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
              <MetaBoard game={game} size={96} blueColor="var(--blue)" redColor="var(--red)" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <div>
                  <div className="row" style={{ marginBottom: 3 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--blue)' }}>X</span>
                    <div className="spacer" />
                    <span className="t-mono" style={{ fontSize: 11, color: 'var(--text-2)' }}>{captureX}/9</span>
                  </div>
                  <ProgressBar value={captureX} max={9} color="var(--blue)" />
                </div>
                <div>
                  <div className="row" style={{ marginBottom: 3 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--red)' }}>O</span>
                    <div className="spacer" />
                    <span className="t-mono" style={{ fontSize: 11, color: 'var(--text-2)' }}>{captureO}/9</span>
                  </div>
                  <ProgressBar value={captureO} max={9} color="var(--red)" />
                </div>
                <div>
                  <div className="row" style={{ marginBottom: 3 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-3)' }}>Open</span>
                    <div className="spacer" />
                    <span className="t-mono" style={{ fontSize: 11, color: 'var(--text-2)' }}>{captureOpen}/9</span>
                  </div>
                  <ProgressBar value={captureOpen} max={9} color="var(--text-3)" />
                </div>
              </div>
            </div>
          </div>

          <div className="spacer" />
        </div>

        {/* CENTER (BOARD) */}
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
          <div className="row" style={{ marginBottom: 12 }}>
            <div>
              <div className="t-h3" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: game.turn === 'X' ? 'var(--blue)' : 'var(--red)' }} />
                {game.turn === 'X' ? `${playerX}'s Turn` : `${playerO}'s Turn`}
              </div>
              <div className="t-cap" style={{ marginTop: 2 }}>
                {game.activeSb !== null
                  ? `Play must continue in sub-board ${['↖', '↑', '↗', '←', '●', '→', '↙', '↓', '↘'][game.activeSb]}`
                  : 'Play may continue in any open sub-board'}
              </div>
            </div>
            <div className="spacer" />
            <button className="btn danger sm" onClick={() => setShowResign(true)}><Icon name="flag" size={13} /> Resign</button>
          </div>

          <div style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 0 }}>
            <div style={{ width: 'min(100%, calc(100vh - 220px))', aspectRatio: '1/1', maxWidth: 680 }}>
              <Board
                game={game}
                canInteract={canInteract}
                onMove={(sb, cell) => {
                  makeMove(sb, cell);
                  if (mode === 'online') sendMove(sb, cell);
                }}
                showCoordinates={showCoordinates}
                highlightLastMove={highlightLastMove}
              />
            </div>
          </div>
        </div>

        {/* RIGHT PANEL */}
        <div className="game-panel-right" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
          <div className="card" style={{ padding: 4, display: 'flex', gap: 2 }}>
            {(['Events', 'Moves'] as const).map((t) => (
              <div key={t} onClick={() => setActiveTab(t)} style={{
                flex: 1, padding: '7px 0', textAlign: 'center', fontSize: 12, fontWeight: 600, borderRadius: 6,
                background: activeTab === t ? 'var(--card-hi)' : 'transparent',
                color: activeTab === t ? 'var(--text)' : 'var(--text-3)', cursor: 'pointer',
              }}>{t}</div>
            ))}
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            {activeTab === 'Moves' && (
              <>
                <div className="row" style={{ padding: '10px 14px 8px', borderBottom: '1px solid var(--border)' }}>
                  <div className="t-tag">Moves · {game.history.length}</div>
                </div>
                <div style={{ flex: 1, overflow: 'auto', padding: '10px 14px', display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', rowGap: 3, fontSize: 12, fontFamily: 'var(--font-mono)', alignContent: 'start' }}>
                  {pairMoves(game.history).map((pair, i) => (
                    <div key={i} style={{ display: 'contents' }}>
                      <div style={{ color: 'var(--text-3)', padding: '2px 8px 2px 0' }}>{pair.n}.</div>
                      <div style={{ color: 'var(--blue)', padding: '2px 8px' }}>{pair.X ? moveStr(pair.X) : '—'}</div>
                      <div style={{ color: 'var(--red)', padding: '2px 8px' }}>{pair.O ? moveStr(pair.O) : '—'}</div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'Events' && (
              mode === 'online' ? (
                <>
                  <div ref={chatRef} style={{ flex: 1, overflow: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
                    {chatItems.length === 0 && (
                      <div className="t-cap" style={{ textAlign: 'center' }}>No messages yet</div>
                    )}
                    {chatItems.map((ev, i) => (
                      ev.kind === 'sys' ? (
                        <div key={i} className="t-cap" style={{ textAlign: 'center', padding: '4px 0', borderBottom: '1px dashed var(--border)' }}>{ev.text}</div>
                      ) : (
                        <div key={i} style={{ display: 'flex', gap: 8 }}>
                          <Avatar name={ev.from} size={24} />
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 11, color: 'var(--text-3)' }}><b style={{ color: 'var(--text-2)' }}>{ev.from}</b> · {ev.t}</div>
                            <div style={{ fontSize: 13 }}>{ev.text}</div>
                          </div>
                        </div>
                      )
                    ))}
                  </div>
                  <div style={{ borderTop: '1px solid var(--border)', padding: 10, display: 'flex', gap: 6 }}>
                    <input
                      className="input"
                      placeholder="Type a message..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleSendChat(); }}
                      style={{ padding: '7px 10px', fontSize: 12 }}
                    />
                    <button className="btn icon ghost" onClick={handleSendChat}><Icon name="send" size={14} /></button>
                  </div>
                </>
              ) : (
                <div style={{ flex: 1, overflow: 'auto', padding: 14 }}>
                  <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0' }}>Game started · Local mode</div>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
