import { useTranslation } from 'react-i18next';
import { usedSeconds } from '@ultimate-tricki/game-core';
import { ResultModal, type ResultKind } from '@/components/game/ResultModal';
import { useMatchPlayers } from '@/hooks/useMatchPlayers';
import { useMatchRating } from '@/hooks/useMatchRating';
import { useRematchOffer } from '@/hooks/useRematchOffer';
import { useSaveMatch } from '@/hooks/useSaveMatch';
import { isSupabaseConfigured } from '@/services/supabase.service';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useRatingResultStore } from '@/stores/ratingResult.store';
import { useUserStore } from '@/stores/userStore';

interface MatchResultProps {
  onClose: () => void;
  onNavigateHome: () => void;
  /** Asks the online rival for another match. */
  onRequestRematch: () => void;
}

/** Result dialog of the finished match, with the actions that apply to it. Renders nothing before the end. */
export function MatchResult({ onClose, onNavigateHome, onRequestRematch }: MatchResultProps): React.ReactElement | null {
  const { game, gameWinner, terminationReason, playerX, playerO, mode, timeX, timeO, timeControl, playedMs, rematchLocalGame } = useGameStore();
  const { mySide, wasAuthoritative } = useNetworkStore();
  const session = useUserStore((s) => s.session);
  const rating = useRatingResultStore((s) => s.result);
  const { t } = useTranslation();
  const { rating: matchKind } = useMatchRating();
  const offer = useRematchOffer();
  const [x, o] = useMatchPlayers();
  // An online match can be resumed on another device, so its clocks are the
  // only full record; without them, what was played here is the best one.
  const durationSeconds = mode === 'online' && !timeControl.unlimited
    ? usedSeconds(timeControl, { timeX, timeO }, game.history.length)
    : Math.round(playedMs / 1000);
  const { saveState, saveMatch } = useSaveMatch(durationSeconds);

  if (gameWinner === null) return null;

  // Online is judged from the viewer's side; local hotseat announces the winning side.
  const kind: ResultKind = gameWinner === 'draw'
    ? 'draw'
    : mode === 'online' && gameWinner !== mySide ? 'defeat' : 'victory';

  return (
    <ResultModal
      kind={kind}
      winner={gameWinner}
      terminationReason={terminationReason}
      playerX={playerX}
      playerO={playerO}
      playerXId={x.userId}
      playerOId={o.userId}
      xCaptures={game.sb.filter((s) => s.winner === 'X').length}
      oCaptures={game.sb.filter((s) => s.winner === 'O').length}
      movesCount={game.history.length}
      durationSeconds={durationSeconds}
      mode={mode}
      rating={rating}
      ratedLabel={mode === 'online' ? t(matchKind === 'rated' ? 'game.matchRated' : 'game.matchCasual') : undefined}
      onClose={onClose}
      onRematch={mode === 'local' ? rematchLocalGame : mode === 'online' ? onRequestRematch : undefined}
      rematch={mode === 'online' ? offer : undefined}
      onNavigateHome={onNavigateHome}
      blueColor="var(--blue)"
      redColor="var(--red)"
      extraActions={
        mode === 'online' && wasAuthoritative ? (
          // Authoritative online matches are archived server-side the
          // instant they end (see _finish_active_match) — no
          // client-triggered save needed. A non-authoritative (guest
          // opponent) online match still falls through to the manual
          // save button below.
          <span className="t-cap">{t('play.savedAuto')}</span>
        ) : session && !session.isAnonymous ? (
          <button className="btn sm" onClick={() => void saveMatch()} disabled={saveState === 'saving' || saveState === 'saved'}>
            {saveState === 'saved' ? t('play.saved') : saveState === 'saving' ? t('common.saving') : t('play.saveMatch')}
          </button>
        ) : isSupabaseConfigured() ? (
          <span className="t-cap">{t('play.signInToSave')}</span>
        ) : null
      }
    />
  );
}
