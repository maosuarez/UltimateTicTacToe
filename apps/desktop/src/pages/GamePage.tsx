import React from 'react';
import type { BotTier } from '@ultimate-tricki/ui/avatars';
import { Icon, Avatar } from '../components/ui';
import { UltimateBoard, MetaBoard } from '../components/game';
import type { ScreenName, ModalName, MoveHistory } from '@ultimate-tricki/types';
import { agentTierFromId } from '@/config/aiAgents';
import { useGameStore } from '../stores/gameStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useNetworkStore } from '../stores/network.store';
import { useMatchStore } from '../stores/matchStore';
import { useUserStore } from '../stores/userStore';
import { playMove, playSubBoardCapture } from '@/services/audio.service';
import { useAIAgent } from '../hooks/useAIAgent';
import { useAgentGame } from '../hooks/useAgentGame';
import { useSaveCompletedMatch } from '../hooks/useSaveCompletedMatch';
import { pythonAgentService } from '@/services/native/python-agent.service';
import { supabaseService } from '@/services/supabase.service';

interface ViewGameProps {
  blueColor: string;
  redColor: string;
  navigate: (screen: ScreenName) => void;
  openModal?: (modal: ModalName) => void;
  onSendMove?: (sb: number, cell: number) => void;
}

interface PlayerCardProps {
  name: string;
  elo?: number;
  country: string;
  color: string;
  side: 'X' | 'O';
  timeLabel: string;
  active: boolean;
  captures: number;
  isYou?: boolean;
  botTier?: BotTier;
}

interface CaptureRowProps {
  label: string;
  count: number;
  color: string;
}

interface ChatEventData {
  t?: string;
  kind: 'sys' | 'event' | 'move' | 'msg';
  txt: string;
  who?: string;
}

interface ChatEventProps {
  ev: ChatEventData;
  blueColor?: string;
  redColor?: string;
}

interface MovePair {
  n: number;
  X: MoveHistory | null;
  O: MoveHistory | null;
}

function PlayerCard({ name, elo, country, color, side, timeLabel, active, captures, isYou, botTier }: PlayerCardProps): React.ReactElement {
  return (
    <div className="card" style={{
      padding: 12,
      border: active ? `1px solid ${color}` : '1px solid var(--border)',
      boxShadow: active
        ? `0 0 0 1px ${color}, 0 0 20px ${color === 'var(--blue)' ? 'rgba(59,130,246,.2)' : color === 'var(--red)' ? 'rgba(239,68,68,.2)' : 'rgba(0,0,0,.2)'}`
        : 'none',
      transition: 'all var(--t-base) var(--ease)',
      position: 'relative',
    }}>
      <div className="row" style={{ gap: 10 }}>
        <div style={{ position: 'relative' }}>
          <Avatar name={name} size={40} square status="online" botTier={botTier}
                  gradient={side === 'X' ? 'linear-gradient(140deg,#3B82F6,#1D4ED8)' : 'linear-gradient(140deg,#EF4444,#B91C1C)'} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{name}</span>
            {isYou && <span className="chip" style={{ padding: '1px 6px', fontSize: 9 }}>YOU</span>}
          </div>
          <div className="t-cap t-mono">{elo !== undefined ? `ELO ${elo} · ${country}` : '— Local'}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="t-mono" style={{
            fontSize: 22, fontWeight: 700, letterSpacing: '-.01em',
            color: active ? color : 'var(--text-2)',
          }}>{timeLabel}</div>
          <div className="t-cap" style={{ textAlign: 'right' }}>{captures} boards</div>
        </div>
      </div>
      {active && (
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
          background: color, borderRadius: '3px 0 0 3px',
        }}/>
      )}
    </div>
  );
}

function CaptureRow({ label, count, color }: CaptureRowProps): React.ReactElement {
  return (
    <div className="row" style={{ gap: 8 }}>
      <span style={{ fontSize: 12, fontWeight: 700, color, width: 16 }}>{label}</span>
      <div style={{ flex: 1, height: 6, background: 'var(--surface-2)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ width: `${(count / 9) * 100}%`, height: '100%', background: color, borderRadius: 3 }}/>
      </div>
      <span className="t-mono" style={{ fontSize: 11, color: 'var(--text-2)', width: 18, textAlign: 'right' }}>{count}/9</span>
    </div>
  );
}

function ChatEvent({ ev, blueColor: _blueColor, redColor: _redColor }: ChatEventProps): React.ReactElement {
  if (ev.kind === 'sys') {
    return (
      <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0', borderBottom: '1px dashed var(--border)' }}>
        {ev.txt}
      </div>
    );
  }
  if (ev.kind === 'event') {
    return <div style={{ fontSize: 12, color: 'var(--text-2)', padding: '4px 0' }}>{ev.txt}</div>;
  }
  if (ev.kind === 'move') {
    return (
      <div style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
        <span style={{ color: 'var(--text-dim)' }}>{ev.t}</span> · {ev.txt}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <Avatar name={ev.who ?? '?'} size={24} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
          <b style={{ color: 'var(--text-2)' }}>{ev.who}</b> · {ev.t}
        </div>
        <div style={{ fontSize: 13 }}>{ev.txt}</div>
      </div>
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
  const sbLabels = ['A','B','C','D','E','F','G','H','I'];
  return `${sbLabels[m.sb]}${m.cell + 1}`;
}

export function ViewGame({
  blueColor,
  redColor,
  navigate,
  openModal,
  onSendMove,
}: ViewGameProps): React.ReactElement {
  const { game, makeMove, playerX, playerO, chatMessages, gameWinner, isActive, timeX, timeO, tickTimer, aiAgentId, customModelIr, botSide, mode } = useGameStore();
  // Custom Python agents have no fixed difficulty id, so they always map to the
  // 'custom' (Neural Master) avatar; built-in agents resolve their tier from `aiAgentId`.
  const botTier: BotTier | undefined = mode === 'custom_agent' ? 'custom' : mode === 'ai' ? agentTierFromId(aiAgentId) : undefined;
  const resetGame = useGameStore((s) => s.resetGame);
  const { showCoordinates, highlightLastMove } = useSettingsStore();
  const { mySide, isHost, pendingRemoteMove, setPendingRemoteMove, wasAuthoritative } = useNetworkStore();
  const agentSessionId = useMatchStore((s) => s.agentSessionId);
  const clearAgentSession = useMatchStore((s) => s.clearAgentSession);
  const { session, isGuest, refreshAfterMatch } = useUserStore();

  const chatRef = React.useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = React.useState<'Events' | 'Moves'>('Moves');

  // Built-in AI agent
  const { requestMove, isReady: aiReady, startError: aiStartError } = useAIAgent(
    mode === 'ai' ? (aiAgentId ?? null) : null,
    mode === 'ai' ? customModelIr : null,
  );
  const [isThinkingBuiltin, setIsThinkingBuiltin] = React.useState(false);

  // Python custom agent
  const { isThinking: isThinkingAgent } = useAgentGame(mode === 'custom_agent' ? agentSessionId : null);

  const isThinking = isThinkingBuiltin || isThinkingAgent;

  // Persist match to Supabase when the game ends.
  useSaveCompletedMatch(gameWinner);

  // Play sounds on each move — detects new sub-board captures vs plain moves
  const historyLength = game.history.length;
  const prevHistoryLength = React.useRef(0);
  const prevSubWinners = React.useRef<(string | null)[]>(game.sb.map((s) => s.winner));

  React.useEffect(() => {
    if (historyLength > prevHistoryLength.current) {
      const newWin = game.sb.some((s, i) => s.winner && !prevSubWinners.current[i]);
      if (newWin) {
        playSubBoardCapture();
      } else {
        playMove();
      }
      prevHistoryLength.current = historyLength;
      prevSubWinners.current = game.sb.map((s) => s.winner);
    }
  }, [historyLength, game.sb]);

  // Trigger built-in AI move when it's the bot's turn (mode === 'ai')
  React.useEffect(() => {
    if (!aiReady || !requestMove) return;
    if (!botSide) return;
    if (game.turn !== botSide) return;
    if (gameWinner !== null) return;

    setIsThinkingBuiltin(true);

    requestMove(game, 2000)
      .then((mv) => {
        makeMove(mv.sb, mv.cell);
      })
      .catch((err) => {
        console.error('[AI] request_move failed:', err);
      })
      .finally(() => {
        setIsThinkingBuiltin(false);
      });
  }, [game.turn, game, botSide, gameWinner, makeMove, aiReady, requestMove]);

  // Clean up the Python agent session when a custom_agent game ends
  React.useEffect(() => {
    if (mode !== 'custom_agent') return;
    if (gameWinner === null) return;
    if (!agentSessionId) return;

    pythonAgentService.endSession(agentSessionId).catch((err: unknown) => {
      console.error('[useAgentGame] endSession failed:', err);
    });
    clearAgentSession();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameWinner, mode]);

  // Persist online match header + moves to Supabase when the game ends —
  // only for a non-authoritative (guest opponent) match. An authoritative
  // match is already archived server-side the instant it ends (see
  // _finish_active_match), so saving it again here would just create a
  // second, redundant matches row.
  const onlineSavedRef = React.useRef(false);
  React.useEffect(() => {
    if (mode !== 'online') return;
    if (gameWinner === null) { onlineSavedRef.current = false; return; }
    if (onlineSavedRef.current) return;
    if (isGuest || !session) return;
    if (wasAuthoritative) {
      // Already archived server-side; its insert trigger updated stats/rating.
      onlineSavedRef.current = true;
      void refreshAfterMatch(session.userId);
      return;
    }
    if (!isHost) return;

    onlineSavedRef.current = true;

    const now = new Date().toISOString();
    const historySnapshot: MoveHistory[] = [...game.history];
    const matchId = crypto.randomUUID();

    const matchData = {
      id:              matchId,
      mode:            'online' as const,
      playerXId:       session.userId,
      playerOId:       null,
      playerXName:     playerX,
      playerOName:     playerO,
      result:          gameWinner === 'draw' ? ('draw' as const) : gameWinner === 'X' ? ('x_wins' as const) : ('o_wins' as const),
      totalMoves:      historySnapshot.length,
      durationSeconds: 0,
      ratingChangeX:   0,
      ratingChangeO:   0,
      startedAt:       now,
      endedAt:         now,
      createdAt:       now,
    };

    const userId = session.userId;
    supabaseService.matches.saveMatch(matchData).then((saved) => {
      void refreshAfterMatch(userId);
      const moveRows = historySnapshot.map((m: MoveHistory, i) => ({
        moveNumber:  i + 1,
        player:      m.by === 'X' ? ('x' as const) : ('o' as const),
        macroRow:    Math.floor(m.sb / 3),
        macroCol:    m.sb % 3,
        microRow:    Math.floor(m.cell / 3),
        microCol:    m.cell % 3,
        // ms since match start (an int4 column — never a wall-clock epoch);
        // this path has no timing, so every move is stamped 0.
        timestampMs: 0,
      }));
      supabaseService.matches.saveMatchMoves(saved.id, moveRows).catch((err: unknown) => {
        console.error('[GamePage] Failed to persist online match moves:', err);
      });
    }).catch((err: unknown) => {
      console.error('[GamePage] Failed to persist online match:', err);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameWinner, mode]);

  // Tick the active player's clock — stops when game is over
  React.useEffect(() => {
    if (gameWinner !== null) return;
    const t = setInterval(() => { tickTimer(); }, 1000);
    return () => clearInterval(t);
  }, [game.turn, gameWinner, tickTimer]);

  // Open result modal when the game ends
  React.useEffect(() => {
    if (gameWinner === null) return;
    if (gameWinner === 'draw') {
      openModal?.('draw');
    } else if (mode === 'online') {
      // Evaluated from the local viewer's side.
      openModal?.(gameWinner === mySide ? 'victory' : 'defeat');
    } else if (mode === 'ai' || mode === 'custom_agent') {
      // The human is the side the bot isn't playing (bot defaults to 'O').
      openModal?.(gameWinner === (botSide ?? 'O') ? 'defeat' : 'victory');
    } else {
      // Local hotseat: the modal announces the winning side, no viewer framing.
      openModal?.('victory');
    }
    console.log('[Game] Result:', { winner: gameWinner, mode, playerX, playerO, moves: game.history.length });
  }, [gameWinner, openModal, mode, playerX, playerO, game.history.length, mySide, botSide]);

  // Apply incoming remote move
  React.useEffect(() => {
    if (!pendingRemoteMove) return;
    makeMove(pendingRemoteMove.sb, pendingRemoteMove.cell);
    setPendingRemoteMove(null);
  }, [pendingRemoteMove, makeMove, setPendingRemoteMove]);

  // Auto-scroll chat to bottom when new messages arrive
  React.useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [chatMessages]);

  if (!isActive) {
    const idleKeyframes = `
      @keyframes idle-float {
        0%, 100% { transform: translateY(0px); }
        50%       { transform: translateY(-6px); }
      }
      @keyframes line-draw {
        to { stroke-dashoffset: 0; }
      }
      @keyframes cell-appear {
        0%   { opacity: 0; transform: scale(0.4); }
        60%  { opacity: 1; transform: scale(1.15); }
        100% { opacity: 1; transform: scale(1); }
      }
      @media (prefers-reduced-motion: reduce) {
        .idle-board-wrap * { animation: none !important; }
      }
    `;

    const LINE_LEN = 86;
    const LINE_DUR = 0.55;
    const LINE_STAGGER = 0.18;

    return (
      <div className="fade-in game-grid" style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}>
        <style dangerouslySetInnerHTML={{ __html: idleKeyframes }} />
        <div />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
          <div className="card" style={{ padding: '44px 40px 40px', textAlign: 'center', maxWidth: 420 }}>

            {/* Animated mini Ultimate TTT board */}
            <div
              className="idle-board-wrap"
              style={{
                display: 'inline-block',
                marginBottom: 24,
                animation: 'idle-float 3.6s ease-in-out infinite',
                animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.4}s`,
              }}
            >
              <svg
                width={96}
                height={96}
                viewBox="0 0 96 96"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <line
                  x1={32} y1={4} x2={32} y2={92}
                  stroke="var(--border-hi)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeDasharray={LINE_LEN}
                  strokeDashoffset={LINE_LEN}
                  style={{
                    animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`,
                    animationDelay: `${LINE_STAGGER * 0}s`,
                  }}
                />
                <line
                  x1={64} y1={4} x2={64} y2={92}
                  stroke="var(--border-hi)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeDasharray={LINE_LEN}
                  strokeDashoffset={LINE_LEN}
                  style={{
                    animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`,
                    animationDelay: `${LINE_STAGGER * 1}s`,
                  }}
                />
                <line
                  x1={4} y1={32} x2={92} y2={32}
                  stroke="var(--border-hi)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeDasharray={LINE_LEN}
                  strokeDashoffset={LINE_LEN}
                  style={{
                    animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`,
                    animationDelay: `${LINE_STAGGER * 2}s`,
                  }}
                />
                <line
                  x1={4} y1={64} x2={92} y2={64}
                  stroke="var(--border-hi)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeDasharray={LINE_LEN}
                  strokeDashoffset={LINE_LEN}
                  style={{
                    animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`,
                    animationDelay: `${LINE_STAGGER * 3}s`,
                  }}
                />

                <g
                  style={{
                    opacity: 0,
                    transformOrigin: '16px 16px',
                    animation: `cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards`,
                    animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.05}s`,
                  }}
                >
                  <line x1={9} y1={9} x2={23} y2={23} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
                  <line x1={23} y1={9} x2={9} y2={23} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
                </g>

                <circle
                  cx={48}
                  cy={48}
                  r={9}
                  stroke="var(--red)"
                  strokeWidth={2.2}
                  fill="none"
                  style={{
                    opacity: 0,
                    transformOrigin: '48px 48px',
                    animation: `cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards`,
                    animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.2}s`,
                  }}
                />

                <g
                  style={{
                    opacity: 0,
                    transformOrigin: '80px 80px',
                    animation: `cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards`,
                    animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.35}s`,
                  }}
                >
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
              <button className="btn primary" onClick={() => navigate('create')}>Create Game</button>
              <button className="btn ghost" onClick={() => navigate('join')}>Join Game</button>
            </div>
          </div>
        </div>
        <div />
      </div>
    );
  }

  const fmt = (s: number): string =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const chatEvents: ChatEventData[] = chatMessages.map((m) => ({
    kind: 'msg',
    who: m.who,
    txt: m.text,
    t: m.timestamp,
  }));

  const pingBars = [12,8,14,10,16,9,11,7,13,10,12,15,8,11,9,13,10,8,12,9,11];

  return (
    <div className="fade-in game-grid" style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}>
      {/* LEFT PANEL */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        {/* Game info */}
        <div className="card" style={{ padding: 14 }}>
          <div className="row" style={{ marginBottom: 10 }}>
            <span className="chip blue">
              <Icon name={mode === 'ai' || mode === 'custom_agent' ? 'cpu' : mode === 'online' ? 'globe' : 'bolt'} size={11}/>
              {mode === 'ai' ? 'vs AI · ' + playerO : mode === 'custom_agent' ? 'vs ' + playerO : mode === 'online' ? 'Online' : 'Local'}
            </span>
            <div className="spacer" />
            <span className="t-cap t-mono">{mode === 'online' ? 'ONLINE' : mode === 'ai' || mode === 'custom_agent' ? 'AI' : 'LOCAL'}</span>
          </div>
          <div className="t-tag" style={{ marginBottom: 4 }}>Mode</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            {mode === 'ai' ? playerX + ' vs ' + playerO : mode === 'custom_agent' ? playerX + ' vs ' + playerO : mode === 'online' ? 'Online · Ranked' : playerX + ' vs ' + playerO}
          </div>
        </div>

        <PlayerCard
          name={playerO} country="—" color={redColor}
          side="O" timeLabel={fmt(timeO)} active={game.turn === 'O'}
          captures={game.sb.filter((s) => s.winner === 'O').length}
          botTier={botSide === 'O' ? botTier : undefined}
        />
        <PlayerCard
          name={playerX} country="—" color={blueColor}
          side="X" timeLabel={fmt(timeX)} active={game.turn === 'X'}
          captures={game.sb.filter((s) => s.winner === 'X').length}
          isYou
          botTier={botSide === 'X' ? botTier : undefined}
        />

        {/* Connection */}
        <div className="card" style={{ padding: 12 }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <Icon name="wifi" size={14} style={{ color: 'var(--green)' }} />
            <span style={{ fontSize: 12, fontWeight: 600 }}>Local mode</span>
            <div className="spacer" />
            <span className="t-cap t-mono">0 ms</span>
          </div>
          <div style={{ display: 'flex', gap: 2, height: 18, alignItems: 'flex-end' }}>
            {pingBars.map((h, i) => (
              <div key={i} style={{
                flex: 1, height: h, background: 'var(--green)',
                borderRadius: 1, opacity: 0.45 + (i / 30),
              }}/>
            ))}
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <span className="t-cap">Zero latency</span><div className="spacer"/>
            <span className="t-cap t-mono">local match</span>
          </div>
        </div>

        {/* Meta overview */}
        <div className="card" style={{ padding: 14 }}>
          <div className="t-tag" style={{ marginBottom: 10 }}>Overview</div>
          <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
            <MetaBoard game={game} size={96} blueColor={blueColor} redColor={redColor} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
              <CaptureRow label="X" count={game.sb.filter((s) => s.winner === 'X').length} color={blueColor} />
              <CaptureRow label="O" count={game.sb.filter((s) => s.winner === 'O').length} color={redColor} />
              <CaptureRow label="Open" count={game.sb.filter((s) => !s.winner).length} color="var(--text-3)" />
            </div>
          </div>
        </div>

        <div className="spacer" />
      </div>

      {/* CENTER (BOARD) */}
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
        {/* Header */}
        <div className="row" style={{ marginBottom: 12 }}>
          <div>
            <div className="t-h3" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                width: 8, height: 8, borderRadius: '50%',
                background: game.turn === 'X' ? blueColor : redColor,
                boxShadow: `0 0 8px ${game.turn === 'X' ? blueColor : redColor}`,
              }}/>
              {game.turn === 'X' ? `${playerX}'s Turn` : `${playerO}'s Turn`}
              {isThinking && (
                <span className="t-cap" style={{ color: 'var(--text-3)', marginLeft: 8 }}>
                  Thinking...
                </span>
              )}
              {aiStartError && (
                <span className="t-cap" style={{ color: 'var(--red)', marginLeft: 8 }}>
                  The AI could not start: {aiStartError}
                </span>
              )}
            </div>
            <div className="t-cap" style={{ marginTop: 2 }}>
              {game.activeSb !== null
                ? `You must play in sub-board ${['↖','↑','↗','←','●','→','↙','↓','↘'][game.activeSb]}`
                : 'You may play in any open sub-board'}
            </div>
          </div>
          <div className="spacer" />
          <button className="btn ghost sm" onClick={() => openModal?.('settings')}><Icon name="settings" size={14}/></button>
          {customModelIr !== null && (
            <button className="btn ghost sm" onClick={() => { resetGame(); navigate('ai-builder'); }}>
              <Icon name="arrow-l" size={13}/> Back to Builder
            </button>
          )}
          <button className="btn danger sm" onClick={() => openModal?.('flag')}><Icon name="flag" size={13}/> Resign</button>
        </div>

        {/* Board */}
        <div className="board-host">
          <div className="board-frame">
            <UltimateBoard
              game={game}
              blueColor={blueColor}
              redColor={redColor}
              canInteract={
                gameWinner === null &&
                game.turn !== botSide &&
                (mode !== 'online' || game.turn === mySide)
              }
              onMove={(sb, cell) => {
                makeMove(sb, cell);
                if (mode === 'online') onSendMove?.(sb, cell);
              }}
              showCoordinates={showCoordinates}
              highlightLastMove={highlightLastMove}
            />
          </div>
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        {/* Tabs */}
        <div className="card" style={{ padding: 4, display: 'flex', gap: 2 }}>
          {(['Events', 'Moves'] as const).map((t) => (
            <div key={t} onClick={() => setActiveTab(t)} style={{
              flex: 1, padding: '7px 0', textAlign: 'center',
              fontSize: 12, fontWeight: 600,
              borderRadius: 6,
              background: activeTab === t ? 'var(--card-hi)' : 'transparent',
              color: activeTab === t ? 'var(--text)' : 'var(--text-3)',
              cursor: 'pointer',
            }}>{t}</div>
          ))}
        </div>

        {/* Tab content */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {activeTab === 'Moves' && (
            <>
              <div className="row" style={{ padding: '10px 14px 8px', borderBottom: '1px solid var(--border)' }}>
                <div className="t-tag">Moves · {game.history.length}</div>
                <div className="spacer" />
                <span className="chip">turn {game.history.length}</span>
              </div>
              <div style={{
                flex: 1, overflow: 'auto', padding: '10px 14px',
                display: 'grid', gridTemplateColumns: 'auto 1fr 1fr',
                rowGap: 3, fontSize: 12, fontFamily: 'var(--font-mono)',
                alignContent: 'start',
              }}>
                {pairMoves(game.history).map((pair, i) => (
                  <React.Fragment key={i}>
                    <div style={{ color: 'var(--text-3)', padding: '2px 8px 2px 0' }}>{pair.n}.</div>
                    <div style={{ color: blueColor, padding: '2px 8px' }}>
                      {pair.X ? moveStr(pair.X) : '—'}
                    </div>
                    <div style={{ color: redColor, padding: '2px 8px' }}>
                      {pair.O ? moveStr(pair.O) : '—'}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </>
          )}

          {activeTab === 'Events' && (
            <div ref={chatRef} style={{
              flex: 1, overflow: 'auto', padding: 14,
              display: 'flex', flexDirection: 'column', gap: 8,
              minHeight: 0,
            }}>
              {chatEvents.filter((e) => e.kind === 'sys' || e.kind === 'event').length === 0 ? (
                <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0' }}>
                  Game started · Local mode
                </div>
              ) : (
                chatEvents
                  .filter((e) => e.kind === 'sys' || e.kind === 'event')
                  .map((e, i) => (
                    <ChatEvent key={i} ev={e} blueColor={blueColor} redColor={redColor} />
                  ))
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
