import React from 'react';
import { useTranslation } from 'react-i18next';
import type { BotTier } from '@ultimate-tricki/ui/avatars';
import { Icon } from '../components/ui';
import { UltimateBoard } from '../components/game';
import { PlayerCard } from '../components/game/PlayerCard';
import { MatchOverview } from '../components/game/MatchOverview';
import { GameSidePanel } from '../components/game/GameSidePanel';
import { MatchAnnouncer } from '../components/game/MatchAnnouncer';
import { MatchStatusCard } from '../components/game/MatchStatusCard';
import { GameIdle } from '../components/game/GameIdle';
import { formatClock } from '@ultimate-tricki/game-core';
import type { ScreenName, ModalName } from '@ultimate-tricki/types';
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
import { usePlayerIds } from '../hooks/usePlayerIds';
import { usePlayerName } from '../hooks/usePlayerName';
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

export function ViewGame({
  blueColor,
  redColor,
  navigate,
  openModal,
  onSendMove,
  onResign,
  visible = true,
}: ViewGameProps): React.ReactElement {
  const { t } = useTranslation();
  const displayName = usePlayerName();
  const { game, makeMove, playerX: storedX, playerO: storedO, gameWinner, isActive, timeX, timeO, timeControl, tickTimer, aiAgentId, customModelIr, botSide, mode } = useGameStore();
  const playerX = displayName(storedX);
  const playerO = displayName(storedO);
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
  const playerIds = usePlayerIds();
  const agentSessionId = useMatchStore((s) => s.agentSessionId);
  const clearAgentSession = useMatchStore((s) => s.clearAgentSession);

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

  // The rival's request for a rematch is answered in the result, so it opens again.
  const rivalRematch = useNetworkStore((s) => s.rivalRematch);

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
    console.log('[Game] Result:', { winner: gameWinner, mode, playerX: storedX, playerO: storedO, moves: game.history.length });
  }, [gameWinner, openModal, mode, storedX, storedO, game.history.length, mySide, botSide, visible, rivalRematch]);

  if (!isActive) return <GameIdle navigate={navigate} />;

  const placeLabel = mode === 'online' ? t('game.modeOnline') : mode === 'local' ? t('game.modeLocal') : t('game.thisDevice');
  return (
    <div className="fade-in game-grid" style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}>
      <h1 className="sr-only">{t('a11y.screens.game')}</h1>
      <MatchAnnouncer />
      {/* LEFT PANEL */}
      <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        {/* Game info */}
        <div className="card" style={{ padding: 14 }}>
          <div className="row" style={{ marginBottom: 10 }}>
            <span className="chip blue">
              <Icon name={mode === 'ai' || mode === 'custom_agent' ? 'cpu' : mode === 'online' ? 'globe' : 'bolt'} size={11}/>
              {mode === 'ai' ? t('game.vsAi', { name: opponentName }) : mode === 'custom_agent' ? t('game.vsName', { name: opponentName }) : mode === 'online' ? t('game.modeOnline') : t('game.modeLocal')}
            </span>
            <div className="spacer" />
            <span className="t-cap t-mono">{mode === 'online' ? t('game.modeBadgeOnline') : mode === 'ai' || mode === 'custom_agent' ? t('game.modeBadgeAi') : t('game.modeBadgeLocal')}</span>
          </div>
          <div className="t-tag" style={{ marginBottom: 4 }}>{t('game.modeLabel')}</div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            {mode === 'online' ? t(rating === 'rated' ? 'game.onlineRated' : 'game.onlineCasual') : t('game.versus', { x: playerX, o: playerO })}
          </div>
          {mode === 'online' && <RatedMismatch />}
        </div>

        <PlayerCard
          place={placeLabel}
          name={playerO} userId={playerIds.O} country="—" color={redColor} textColor="var(--red-text)"
          timeLabel={formatClock(timeO, timeControl)} active={game.turn === 'O'}
          captures={game.sb.filter((s) => s.winner === 'O').length}
          isYou={youSide === 'O'}
          botTier={botSide === 'O' ? botTier : undefined}
          status={opponentSide === 'O' ? opponentStatus : undefined}
        />
        <PlayerCard
          place={placeLabel}
          name={playerX} userId={playerIds.X} country="—" color={blueColor} textColor="var(--blue-text)"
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
              {t('game.turnOf', { name: game.turn === 'X' ? playerX : playerO })}
              {isThinking && (
                <span className="t-cap" style={{ color: 'var(--text-3)', marginLeft: 8 }}>
                  {t('game.thinking')}
                </span>
              )}
              {aiStartError && (
                <span className="t-cap" style={{ color: 'var(--danger-text)', marginLeft: 8 }}>
                  {t('game.aiStartFailed')} {t(aiStartError)}
                </span>
              )}
            </div>
            <div className="t-cap" style={{ marginTop: 2 }}>
              {game.activeSb !== null
                ? t('game.mustPlayIn', { board: ['↖','↑','↗','←','●','→','↙','↓','↘'][game.activeSb] })
                : t('game.playAnywhere')}
            </div>
          </div>
          <div className="spacer" />
          <button className="btn ghost sm" aria-label={t('a11y.quickSettings')} onClick={() => openModal?.('settings')}><Icon name="settings" size={14}/></button>
          {customModelIr !== null && (
            <button className="btn ghost sm" onClick={() => { resetGame(); navigate('ai-builder'); }}>
              <Icon name="arrow-l" size={13}/> {t('result.backToBuilder')}
            </button>
          )}
          <button className="btn danger sm" onClick={() => (onResign ? onResign() : openModal?.('flag'))}><Icon name="flag" size={13}/> {t('game.resign')}</button>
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
      <GameSidePanel history={game.history} mode={mode} />
    </div>
  );
}
