import type { CSSProperties, ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import type { Player } from '@ultimate-tricki/types';
import type { BotTier } from '@ultimate-tricki/ui/avatars';
import { AccountAvatar } from '../ui';
import { Mark } from '../ui/Mark';
import { ChatBubble } from './ChatBubble';

interface PlayerCardProps {
  side: Player;
  name: string;
  /** Account of the player; omitted when there is none. */
  userId?: string | null;
  color: string;
  /** Under the name: whose turn it is and where to play, or who they are. */
  subtitle: string;
  timeLabel: string;
  /** Little time left: the clock turns red. */
  lowTime?: boolean;
  active: boolean;
  captures: number;
  isYou?: boolean;
  botTier?: BotTier;
  /** Real connection of this player; omitted whenever it is not known. */
  status?: 'online' | 'away' | 'offline';
  /** What the player has just sent. */
  message?: ChatCode | null;
}

/** One side of the match, next to the board: who plays, their sub-boards and their clock. */
export function PlayerCard({ side, name, userId, color, subtitle, timeLabel, lowTime = false, active, captures, isYou, botTier, status, message = null }: PlayerCardProps): ReactElement {
  const { t } = useTranslation();
  return (
    <div className={`player-card${active ? ' active' : ''}`} style={{ '--side': color } as CSSProperties} data-testid={`player-${side}`}>
      <AccountAvatar name={name} userId={userId} size={44} status={status} botTier={botTier}
        gradient={`linear-gradient(140deg, ${color}, color-mix(in srgb, ${color} 70%, black))`} />
      <div className="player-who">
        <div className="player-line">
          <span title={name} className="player-name">{name}</span>
          {isYou && <span className="chip">{t('game.you')}</span>}
        </div>
        <div className="player-sub" title={subtitle}>{subtitle}</div>
      </div>
      {message !== null && <ChatBubble key={message} code={message} />}
      <div className="player-score" title={t('play.boards', { count: captures })}>
        <span aria-hidden="true">{captures}</span>
        <Mark player={side} size={20} blue={color} red={color} />
        <span className="sr-only">{t('play.boards', { count: captures })}</span>
      </div>
      <div className={`player-clock t-mono${lowTime ? ' low' : ''}`}>{timeLabel}</div>
    </div>
  );
}
