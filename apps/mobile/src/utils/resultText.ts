// What the result screen says. Pure: the same match always reads the same.
import type { TFunction } from 'i18next';
import type { Player, TerminationReason } from '@ultimate-tricki/types';

export type Outcome = 'win' | 'loss' | 'draw';

/** "3:12"; null when it is not known. */
export function shortDuration(seconds: number): string | null {
  return seconds > 0 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : null;
}

/** For the person who played; two people on one phone get the winner's name instead. */
export function outcomeTitle(outcome: Outcome, t: TFunction): string {
  return t(outcome === 'draw' ? 'result.draw' : outcome === 'win' ? 'result.youWon' : 'result.youLost');
}

/** The side is only needed when both players typed the same name. */
export function winnerTitle(winner: Player, nameX: string, nameO: string, t: TFunction): string {
  const name = winner === 'X' ? nameX : nameO;
  return t('result.nameWon', { name: nameX === nameO ? `${name} (${winner})` : name });
}

/** How the match ended. `loser` is null when the loser is the person reading. */
export function endingText(outcome: Outcome, reason: TerminationReason | null, loser: string | null, t: TFunction): string {
  if (outcome === 'draw') return t('result.how.draw');
  if (reason === 'resignation' || reason === 'timeout' || reason === 'abandonment') {
    return loser === null ? t(`result.how.${reason}You`) : t(`result.how.${reason}`, { name: loser });
  }
  return t('result.how.line');
}

export function joinLine(...parts: Array<string | null>): string {
  return parts.filter((p) => p !== null && p !== '').join(' · ');
}
