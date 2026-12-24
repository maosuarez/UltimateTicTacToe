'use client';

// Match screen: idle card without a match, otherwise the rival above the board,
// the player below it, and the panel with the chat, the moves and the actions.
// Web has no AI opponent (see the ai-engine spec's "AI Availability by
// Platform"); online moves go through useOnlineGame.

import { useEffect, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import type { Player } from '@ultimate-tricki/types';
import { Board } from '@/components/game/Board';
import { GameSidePanel } from '@/components/play/GameSidePanel';
import { IdleCard } from '@/components/play/IdleCard';
import { MatchAnnouncer } from '@/components/play/MatchAnnouncer';
import { MatchResult } from '@/components/play/MatchResult';
import { MatchStatusCard } from '@/components/play/MatchStatusCard';
import { PlayerCard } from '@/components/play/PlayerCard';
import { QuickSettingsDialog } from '@/components/play/QuickSettingsDialog';
import { ResignDialog } from '@/components/play/ResignDialog';
import { Icon } from '@/components/ui';
import { useMatchClock } from '@/hooks/useMatchClock';
import { useMatchPlayers } from '@/hooks/useMatchPlayers';
import { useMoveInput } from '@/hooks/useMoveInput';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { useStoredMatchRefresh } from '@/hooks/useStoredMatchRefresh';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useSettingsStore } from '@/stores/settingsStore';

export default function PlayPage(): React.ReactElement {
  const router = useRouter();
  const { t } = useTranslation();
  const { confirmResign, showCoordinates, highlightLastMove } = useSettingsStore();
  const { game, gameWinner, isActive, playerX, playerO, mode, startedAt, makeMove, resignLocalGame } = useGameStore();
  const { sendMove, sendResign, sendChat, requestRematch, cleanupRoom, reset: resetOnline } = useOnlineGame(() => {});
  const [showResign, setShowResign] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [resultDismissed, setResultDismissed] = useState(false);

  const { me, card } = useMatchPlayers();
  const { pending, play } = useMoveInput(game, (sb, cell) => {
    makeMove(sb, cell);
    if (mode === 'online') sendMove(sb, cell);
  });

  useMatchClock();
  useStoredMatchRefresh();

  // The rival's request for a rematch is answered in the result, so it opens again.
  const rivalRematch = useNetworkStore((s) => s.rivalRematch);
  useEffect(() => setResultDismissed(false), [startedAt, rivalRematch]);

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

  const online = mode === 'online';
  const finished = gameWinner !== null;
  const rival: Player = me === 'X' ? 'O' : 'X';
  const lit = gameWinner ?? game.turn;

  // Online, sends resign_online_match (or resolves locally for a
  // non-authoritative match). Either way the result dialog shows the outcome.
  const resign = (): void => {
    setShowResign(false);
    if (online) sendResign();
    else resignLocalGame();
  };

  return (
    <div className="match-host">
      <h1 className="sr-only">{t('game.versus', { x: playerX, o: playerO })}</h1>
      <MatchAnnouncer />
      {/* The dialogs stay out of the grid, whose panels can be hidden in narrow windows. */}
      {showOptions && <QuickSettingsDialog onClose={() => setShowOptions(false)} />}
      {showResign && !finished && <ResignDialog onCancel={() => setShowResign(false)} onConfirm={resign} />}
      {!resultDismissed && <MatchResult onClose={() => setResultDismissed(true)} onNavigateHome={() => router.push('/')} onRequestRematch={requestRematch} />}

      <div className="fade-in match-screen">
        <div className="match-stage">
          {[rival, me].map((side, i) => (
            <div key={side} className={`turn-glow ${i === 0 ? 'top' : 'bottom'}${lit === side ? ' on' : ''}`} style={{ '--side': card(side).color } as CSSProperties} />
          ))}
          <div className="match-column">
            <PlayerCard {...card(rival)} />
            <div className="match-board">
              <Board
                game={game}
                canInteract={!finished && (!online || game.turn === me)}
                onMove={play}
                pending={pending}
                showCoordinates={showCoordinates}
                highlightLastMove={highlightLastMove}
                finished={finished}
              />
            </div>
            <PlayerCard {...card(me)} />
          </div>
        </div>
        <aside className="match-panel">
          <MatchStatusCard mode={mode} />
          <GameSidePanel history={game.history} mode={mode} onSendChat={sendChat} />
          <div className="card match-dock">
            <button type="button" onClick={() => setShowOptions(true)}><Icon name="settings" size={18} />{t('game.options')}</button>
            {/* An online resignation always asks: it is a loss for real. */}
            <button type="button" className="danger" disabled={finished} onClick={() => (online || confirmResign ? setShowResign(true) : resign())}><Icon name="flag" size={18} />{t('game.resign')}</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
