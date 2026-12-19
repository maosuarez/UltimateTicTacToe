import React from 'react';
import type { BotTier } from '@ultimate-tricki/ui/avatars';
import { Icon, Avatar } from '../components/ui';
import { UltimateBoard } from '../components/game';
import { PlayerCard } from '../components/game/PlayerCard';
import { MatchOverview } from '../components/game/MatchOverview';
import { MatchStatusCard } from '../components/game/MatchStatusCard';
import { GameIdle } from '../components/game/GameIdle';
import { formatClock } from '@ultimate-tricki/game-core';
import type { ScreenName, ModalName, MoveHistory } from '@ultimate-tricki/types';
import { agentTierFromId } from '@/config/aiAgents';
import { useGameStore } from '../stores/gameStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useNetworkStore } from '../stores/network.store';
import { linkState, localPlayerSide, opponentPresence } from '@/utils/matchStatus';
import { useMatchStore } from '../stores/matchStore';
import { playMove, playSubBoardCapture } from '@/services/audio.service';
import { useAIAgent } from '../hooks/useAIAgent';
import { useAgentGame } from '../hooks/useAgentGame';
import { useAgentTurn } from '../hooks/useAgentTurn';
import { useSaveCompletedMatch } from '../hooks/useSaveCompletedMatch';
import { useSaveRelayedOnlineMatch } from '../hooks/useSaveRelayedOnlineMatch';
import { useStoredMatchRefresh } from '../hooks/useStoredMatchRefresh';
import { useMatchRating } from '../hooks/useMatchRating';
import { RatedMismatch } from '../components/game/RatedMismatch';
import { pythonAgentService } from '@/services/native/python-agent.service';

interface ViewGameProps {
  blueColor: string;
  redColor: string;
  navigate: (screen: ScreenName) => void;
  openModal?: (modal: ModalName) => void;
  /** False while the replay of this game is open: the page stays mounted so nothing runs twice. */
  visible?: boolean;
  onSendMove?: (sb: number, cell: number) => void;
  /** Resign as the player asks for it: confirmed or not, depending on the settings and the mode. */
  onResign?: () => void;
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
  onResign,
  visible = true,
}: ViewGameProps): React.ReactElement {
  const { game, makeMove, playerX, playerO, chatMessages, gameWinner, isActive, timeX, timeO, timeControl, tickTimer, aiAgentId, customModelIr, botSide, mode } = useGameStore();
  // Custom Python agents have no fixed difficulty id, so they always map to the
  // 'custom' (Neural Master) avatar; built-in agents resolve their tier from `aiAgentId`.
  const botTier: BotTier | undefined = mode === 'custom_agent' ? 'custom' : mode === 'ai' ? agentTierFromId(aiAgentId) : undefined;
  const resetGame = useGameStore((s) => s.resetGame);
  const { showCoordinates, highlightLastMove } = useSettingsStore();
  const mySide = useNetworkStore((s) => s.mySide);
  const youSide = localPlayerSide(mode, mySide, botSide);
  const opponentSide = youSide === 'X' ? 'O' : 'X';
  const opponentName = youSide === 'X' ? playerO : playerX;
  const netStatus = useNetworkStore((s) => s.status);
  const netFailure = useNetworkStore((s) => s.failure);
  const opponentAway = useNetworkStore((s) => s.opponentAway);
  const opponentStatus = mode === 'online' ? opponentPresence(linkState({ status: netStatus, failure: netFailure, opponentAway })) : undefined;
  const { rating } = useMatchRating();
  const agentSessionId = useMatchStore((s) => s.agentSessionId);
  const clearAgentSession = useMatchStore((s) => s.clearAgentSession);

  const chatRef = React.useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = React.useState<'Events' | 'Moves'>('Moves');

  // Built-in AI agent
  const { requestMove, startError: aiStartError } = useAIAgent(
    mode === 'ai' ? (aiAgentId ?? null) : null,
    mode === 'ai' ? customModelIr : null,
  );
  const { isThinking: isThinkingBuiltin } = useAgentTurn(requestMove);

  // Python custom agent
  const { isThinking: isThinkingAgent } = useAgentGame(mode === 'custom_agent' ? agentSessionId : null);

  const isThinking = isThinkingBuiltin || isThinkingAgent;

  // Persist match to Supabase when the game ends.
  useSaveCompletedMatch(gameWinner);
  useStoredMatchRefresh();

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

  useSaveRelayedOnlineMatch(gameWinner);

  // Tick the active player's clock — stops when game is over
  React.useEffect(() => {
    if (gameWinner !== null) return;
    const t = setInterval(() => { tickTimer(); }, 1000);
    return () => clearInterval(t);
  }, [game.turn, gameWinner, tickTimer]);

  // Open result modal when the game ends, and again when the screen comes back
  // from the replay of that game (the page stays mounted, hidden, meanwhile).
  React.useEffect(() => {
    if (gameWinner === null || !visible) return;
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
  }, [gameWinner, openModal, mode, playerX, playerO, game.history.length, mySide, botSide, visible]);

  // Auto-scroll chat to bottom when new messages arrive
  React.useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [chatMessages]);

  if (!isActive) return <GameIdle navigate={navigate} />;

  const placeLabel = mode === 'online' ? 'Online' : mode === 'local' ? 'Local' : 'This device';
  const chatEvents: ChatEventData[] = chatMessages.map((m) => ({
    kind: 'msg',
    who: m.who,
    txt: m.text,
    t: m.timestamp,
  }));

  return (
    <div className="fade-in game-grid" style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}>
      {/* LEFT PANEL */}
      <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        {/* Game info */}
        <div className="card" style={{ padding: 14 }}>
          <div className="row" style={{ marginBottom: 10 }}>
            <span className="chip blue">
              <Icon name={mode === 'ai' || mode === 'custom_agent' ? 'cpu' : mode === 'online' ? 'globe' : 'bolt'} size={11}/>
              {mode === 'ai' ? 'vs AI · ' + opponentName : mode === 'custom_agent' ? 'vs ' + opponentName : mode === 'online' ? 'Online' : 'Local'}
            </span>
            <div className="spacer" />
            <span className="t-cap t-mono">{mode === 'online' ? 'ONLINE' : mode === 'ai' || mode === 'custom_agent' ? 'AI' : 'LOCAL'}</span>
          </div>
          <div className="t-tag" style={{ marginBottom: 4 }}>Mode</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            {mode === 'ai' ? playerX + ' vs ' + playerO : mode === 'custom_agent' ? playerX + ' vs ' + playerO : mode === 'online' ? `Online · ${rating === 'rated' ? 'Rated' : 'Casual'}` : playerX + ' vs ' + playerO}
          </div>
          {mode === 'online' && <RatedMismatch />}
        </div>

        <PlayerCard
          place={placeLabel}
          name={playerO} country="—" color={redColor}
          timeLabel={formatClock(timeO, timeControl)} active={game.turn === 'O'}
          captures={game.sb.filter((s) => s.winner === 'O').length}
          isYou={youSide === 'O'}
          botTier={botSide === 'O' ? botTier : undefined}
          status={opponentSide === 'O' ? opponentStatus : undefined}
        />
        <PlayerCard
          place={placeLabel}
          name={playerX} country="—" color={blueColor}
          timeLabel={formatClock(timeX, timeControl)} active={game.turn === 'X'}
          captures={game.sb.filter((s) => s.winner === 'X').length}
          isYou={youSide === 'X'}
          botTier={botSide === 'X' ? botTier : undefined}
          status={opponentSide === 'X' ? opponentStatus : undefined}
        />

        <MatchStatusCard mode={mode} opponent={opponentName} />

        <MatchOverview game={game} blueColor={blueColor} redColor={redColor} finished={gameWinner !== null} />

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
                <span className="t-cap" style={{ color: 'var(--danger-text)', marginLeft: 8 }}>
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
          <button className="btn danger sm" onClick={() => (onResign ? onResign() : openModal?.('flag'))}><Icon name="flag" size={13}/> Resign</button>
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
              finished={gameWinner !== null}
            />
          </div>
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="game-panel-right" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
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
                  {mode === 'online' ? 'Game started · Online' : mode === 'local' ? 'Game started · Local' : 'Game started · Against the AI'}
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
