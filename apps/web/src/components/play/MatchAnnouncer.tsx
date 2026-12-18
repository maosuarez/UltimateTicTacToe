import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { GameState, Player } from '@ultimate-tricki/types';
import { useGameStore } from '@/stores/gameStore';

/** Last move, what it captured, and either the result or where the next player must move. */
export function describeMatch(t: TFunction, game: GameState, names: Record<Player, string>, winner: Player | 'draw' | null): string {
  const parts: string[] = [];
  const last = game.history[game.history.length - 1];
  if (last) {
    parts.push(t('board.announce.move', { name: names[last.by], board: last.sb + 1, cell: last.cell + 1 }));
    // A decided board admits no more moves, so this move is the one that decided it.
    const captured = game.sb[last.sb].winner;
    if (captured === 'draw') parts.push(t('board.announce.boardDrawn', { board: last.sb + 1 }));
    else if (captured) parts.push(t('board.announce.boardWon', { name: names[captured], board: last.sb + 1 }));
  }
  if (winner === 'draw') parts.push(t('board.announce.matchDrawn'));
  else if (winner) parts.push(t('board.announce.matchWon', { name: names[winner] }));
  else if (game.activeSb === null) parts.push(t('board.announce.anyBoard', { name: names[game.turn] }));
  else parts.push(t('board.announce.nextBoard', { name: names[game.turn], board: game.activeSb + 1 }));
  return parts.join(' ');
}

/** Tells screen readers what happens on the board. */
export function MatchAnnouncer(): React.ReactElement {
  const { t } = useTranslation();
  const { game, playerX, playerO, gameWinner } = useGameStore();
  return (
    <div className="sr-only" role="status" data-testid="match-announcer">
      {describeMatch(t, game, { X: playerX, O: playerO }, gameWinner)}
    </div>
  );
}
