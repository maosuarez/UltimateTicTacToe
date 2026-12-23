'use client';

// Match screen: idle card without a match, otherwise players and clocks, board
// and history in three columns. Web has no AI opponent (see the ai-engine
// spec's "AI Availability by Platform"); online moves go through useOnlineGame.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { BoardPanel } from '@/components/play/BoardPanel';
import { HistoryPanel } from '@/components/play/HistoryPanel';
import { IdleCard } from '@/components/play/IdleCard';
import { MatchAnnouncer } from '@/components/play/MatchAnnouncer';
import { MatchInfoPanel } from '@/components/play/MatchInfoPanel';
import { MatchResult } from '@/components/play/MatchResult';
import { ResignDialog } from '@/components/play/ResignDialog';
import { useMatchClock } from '@/hooks/useMatchClock';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { useStoredMatchRefresh } from '@/hooks/useStoredMatchRefresh';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useSettingsStore } from '@/stores/settingsStore';

export default function PlayPage(): React.ReactElement {
  const router = useRouter();
  const { t } = useTranslation();
  const confirmResign = useSettingsStore((s) => s.confirmResign);
  const { isActive, playerX, playerO, mode, startedAt, makeMove, resignLocalGame } = useGameStore();
  const { sendMove, sendResign, sendChat, requestRematch, cleanupRoom, reset: resetOnline } = useOnlineGame(() => {});
  const [showResign, setShowResign] = useState(false);
  const [resultDismissed, setResultDismissed] = useState(false);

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

  // Online, sends resign_online_match (or resolves locally for a
  // non-authoritative match). Either way the result dialog shows the outcome.
  const resign = (): void => {
    setShowResign(false);
    if (mode === 'online') sendResign();
    else resignLocalGame();
  };

  const handleMove = (sb: number, cell: number): void => {
    makeMove(sb, cell);
    if (mode === 'online') sendMove(sb, cell);
  };

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <h1 className="sr-only">{t('game.versus', { x: playerX, o: playerO })}</h1>
      <MatchAnnouncer />
      {/* The dialogs stay out of the grid, whose panels can be hidden in narrow windows. */}
      {showResign && <ResignDialog online={mode === 'online'} onCancel={() => setShowResign(false)} onConfirm={resign} />}
      {!resultDismissed && <MatchResult onClose={() => setResultDismissed(true)} onNavigateHome={() => router.push('/')} onRequestRematch={requestRematch} />}

      <div className="fade-in game-grid match-view">
        <MatchInfoPanel />
        <BoardPanel onMove={handleMove} onResign={() => (confirmResign ? setShowResign(true) : resign())} />
        <HistoryPanel onSendChat={sendChat} />
      </div>
    </div>
  );
}
