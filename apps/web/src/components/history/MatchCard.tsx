'use client';

import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Player } from '@ultimate-tricki/types';
import type { RemoteMatch } from '@/types/match.types';
import { Icon, Mark } from '@/components/ui';
import { ReplayThumbnail } from '@/components/replay/ReplayThumbnail';
import { useFormat } from '@/hooks/useFormat';
import { useBotName } from '@/hooks/useBotName';
import { matchTone, matchWinner, splitBotName, viewerSide, type MatchTone } from '@/utils/historyView';

const TONE_COLOR: Record<MatchTone, string> = { win: 'var(--green-text)', loss: 'var(--danger-text)', draw: 'var(--text-2)', neutral: 'var(--text)' };

interface SideProps { side: Player; name: string; level?: string; lost: boolean; color: string }

/** One player with their mark, on their side of the card; the one who lost is dimmed. */
function Side({ side, name, level, lost, color }: SideProps): React.ReactElement {
  return (
    <div className={`duel-side${side === 'O' ? ' right' : ''}${lost ? ' lost' : ''}`}>
      <span className="duel-mark" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)` }}>
        <Mark player={side} size={26} blue={color} red={color} />
      </span>
      <span className="duel-names">
        <span className="duel-name" title={name}>{name}</span>
        {level && <span className="duel-level">{level}</span>}
      </span>
    </div>
  );
}

interface MatchCardProps {
  match: RemoteMatch;
  viewerId: string | null;
  blueColor: string;
  redColor: string;
  onOpen: (match: RemoteMatch) => void;
}

/** One finished match as a duel around its final board. The whole card opens the replay. */
export const MatchCard = memo(function MatchCard({ match, viewerId, blueColor, redColor, onOpen }: MatchCardProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const playerName = useBotName();
  const [x, o] = [playerName(match.playerXName), playerName(match.playerOName)];
  const winner = matchWinner(match);
  const tone = matchTone(match, viewerId);
  const side = viewerSide(match, viewerId);
  const result = tone === 'win' ? t('game.victory')
    : tone === 'loss' ? t('game.defeat')
      : tone === 'draw' ? t('game.draw')
        : winner === null ? t('history.abandoned')
          : x === o ? t('history.sideWins', { side: winner }) : t('history.nameWon', { name: splitBotName(winner === 'X' ? x : o, match.mode).name });
  const change = match.mode === 'online' && match.isRated !== false && side !== null ? (side === 'X' ? match.ratingChangeX : match.ratingChangeO) : null;
  const facts = [t(`history.modes.${match.mode}`), t('home.movesCount', { count: match.totalMoves }), format.duration(match.durationSeconds), format.time(match.endedAt)];
  return (
    <button type="button" className={`card match-card tone-${tone}`} aria-label={t('history.openReplay', { x, o, result })} onClick={() => onOpen(match)}>
      <span className="duel">
        <Side side="X" {...splitBotName(x, match.mode)} lost={winner === 'O'} color={blueColor} />
        <ReplayThumbnail matchId={match.id} size={72} blueColor={blueColor} redColor={redColor} />
        <Side side="O" {...splitBotName(o, match.mode)} lost={winner === 'X'} color={redColor} />
      </span>
      <span className="match-foot">
        <span className="match-facts">{facts.join(' · ')}</span>
        <span className="match-result" style={{ color: TONE_COLOR[tone] }}>
          <span title={result}>{result}</span>
          {change !== null && change !== 0 && <span className="t-mono">{change > 0 ? `+${change}` : `−${-change}`}</span>}
        </span>
        <span className="match-replay"><Icon name="play" size={11} /> {t('history.replay')}</span>
      </span>
    </button>
  );
});
