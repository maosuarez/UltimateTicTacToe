import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import type { ScreenName, ModalName, Player } from '@ultimate-tricki/types';
import { useGameStore } from '../stores/gameStore';
import { useMatchStore } from '../stores/matchStore';
import { useNetworkStore } from '../stores/network.store';
import { useSettingsStore } from '../stores/settingsStore';
import { Icon } from '../components/ui';
import { UltimateBoard } from '../components/game';
import { GameIdle } from '../components/game/GameIdle';
import { GameSidePanel } from '../components/game/GameSidePanel';
import { MatchAnnouncer } from '../components/game/MatchAnnouncer';
import { MatchStatusCard } from '../components/game/MatchStatusCard';
import { PlayerCard } from '../components/game/PlayerCard';
import { useAIAgent } from '../hooks/useAIAgent';
import { useAgentGame } from '../hooks/useAgentGame';
import { useAgentTurn } from '../hooks/useAgentTurn';
import { useMatchLifecycle } from '../hooks/useMatchLifecycle';
import { useMatchPlayers } from '../hooks/useMatchPlayers';
import { useMoveInput } from '../hooks/useMoveInput';

interface ViewGameProps {
  blueColor: string;
  redColor: string;
  navigate: (screen: ScreenName) => void;
  openModal?: (modal: ModalName) => void;
  /** False while the replay of this game is open: the page stays mounted so nothing runs twice. */
  visible?: boolean;
  onSendMove?: (sb: number, cell: number) => void;
  onSendChat?: (code: ChatCode) => void;
  /** Resign as the player asks for it: confirmed or not, depending on the settings and the mode. */
  onResign?: () => void;
}

/** The match: the rival above the board, the player below it, and the panel with the chat, the moves and the actions. */
export function ViewGame({ blueColor, redColor, navigate, openModal, onSendMove, onSendChat, onResign, visible = true }: ViewGameProps): React.ReactElement {
  const { t } = useTranslation();
  const { game, makeMove, gameWinner, isActive, aiAgentId, customModelIr, botSide, mode, resetGame } = useGameStore();
  const { showCoordinates, highlightLastMove } = useSettingsStore();
  const mySide = useNetworkStore((s) => s.mySide);
  const agentSessionId = useMatchStore((s) => s.agentSessionId);

  const builtIn = useAIAgent(mode === 'ai' ? (aiAgentId ?? null) : null, mode === 'ai' ? customModelIr : null);
  const builtInTurn = useAgentTurn(builtIn.requestMove);
  const pythonTurn = useAgentGame(mode === 'custom_agent' ? agentSessionId : null);
  const { me, card } = useMatchPlayers(builtInTurn.isThinking || pythonTurn.isThinking);
  useMatchLifecycle(openModal, visible);

  const { pending, play } = useMoveInput(game, (sb, cell) => {
    makeMove(sb, cell);
    if (mode === 'online') onSendMove?.(sb, cell);
  });

  if (!isActive) return <GameIdle navigate={navigate} />;

  const finished = gameWinner !== null;
  const rival: Player = me === 'X' ? 'O' : 'X';
  const colorOf = (side: Player): string => (side === 'X' ? blueColor : redColor);
  const lit = gameWinner ?? game.turn;
  return (
    <div className="fade-in match-screen">
      <h1 className="sr-only">{t('a11y.screens.game')}</h1>
      <MatchAnnouncer />
      <div className="match-stage">
        <div className={`turn-glow top${lit === rival ? ' on' : ''}`} style={{ '--side': colorOf(rival) } as React.CSSProperties} />
        <div className={`turn-glow bottom${lit === me ? ' on' : ''}`} style={{ '--side': colorOf(me) } as React.CSSProperties} />
        <div className="match-column">
          <PlayerCard {...card(rival)} color={colorOf(rival)} />
          <div className="match-board">
            <UltimateBoard
              game={game}
              blueColor={blueColor}
              redColor={redColor}
              canInteract={!finished && game.turn !== botSide && (mode !== 'online' || game.turn === mySide)}
              onMove={play}
              pending={pending}
              showCoordinates={showCoordinates}
              highlightLastMove={highlightLastMove}
              finished={finished}
            />
            {builtIn.startError && <div className="match-notice" role="alert">{t('game.aiStartFailed')} {t(builtIn.startError)}</div>}
          </div>
          <PlayerCard {...card(me)} color={colorOf(me)} />
        </div>
      </div>
      <aside className="match-panel">
        <MatchStatusCard mode={mode} opponent={card(rival).name} />
        <GameSidePanel history={game.history} mode={mode} onSendChat={onSendChat} />
        <div className="card match-dock">
          <button type="button" onClick={() => openModal?.('settings')}><Icon name="settings" size={18} />{t('game.options')}</button>
          {customModelIr !== null && (
            <button type="button" onClick={() => { resetGame(); navigate('ai-builder'); }}><Icon name="arrow-l" size={18} />{t('result.backToBuilder')}</button>
          )}
          <button type="button" className="danger" onClick={() => (onResign ? onResign() : openModal?.('flag'))}><Icon name="flag" size={18} />{t('game.resign')}</button>
        </div>
      </aside>
    </div>
  );
}
