import React from 'react';
import { useTranslation } from 'react-i18next';
import type { BotTier } from '@ultimate-tricki/ui/avatars';
import { AccountAvatar } from '../ui';

interface PlayerCardProps {
  name: string;
  /** Account of the player; omitted when there is none. */
  userId?: string | null;
  elo?: number;
  country: string;
  color: string;
  /** The color as text: the player color itself can be too faint on the card. */
  textColor?: string;
  timeLabel: string;
  active: boolean;
  captures: number;
  isYou?: boolean;
  botTier?: BotTier;
  /** Where this player plays from, shown under the name when there is no rating. */
  place?: string;
  /** Real connection of this player; omitted whenever it is not known. */
  status?: 'online' | 'away' | 'offline';
}

export function PlayerCard({ name, userId, elo, country, color, textColor = color, timeLabel, active, captures, isYou, botTier, place, status }: PlayerCardProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="card" style={{
      padding: 10,
      border: active ? `1px solid ${color}` : '1px solid var(--border)',
      boxShadow: active
        ? `0 0 0 1px ${color}, 0 0 20px ${color === 'var(--blue)' ? 'rgba(59,130,246,.2)' : color === 'var(--red)' ? 'rgba(239,68,68,.2)' : 'rgba(0,0,0,.2)'}`
        : 'none',
      transition: 'all var(--t-base) var(--ease)',
      position: 'relative',
    }}>
      <div className="row" style={{ gap: 8 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <AccountAvatar name={name} userId={userId} size={40} status={status} botTier={botTier}
                  gradient={`linear-gradient(140deg, ${color}, color-mix(in srgb, ${color} 70%, black))`} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div title={name} style={{ fontWeight: 700, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span className="t-cap t-mono" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {elo !== undefined ? `ELO ${elo} · ${country}` : `— ${place ?? t('game.modeLocal')}`}
            </span>
            {isYou && <span className="chip" style={{ padding: '1px 6px', fontSize: 9, flexShrink: 0 }}>{t('game.you')}</span>}
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className="t-mono" style={{
            fontSize: 18, fontWeight: 700, letterSpacing: '-.01em',
            color: active ? textColor : 'var(--text-2)',
          }}>{timeLabel}</div>
          <div className="t-cap" style={{ textAlign: 'right' }}>{t('play.boards', { count: captures })}</div>
        </div>
      </div>
      {active && (
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
          background: color, borderRadius: '3px 0 0 3px',
        }}/>
      )}
    </div>
  );
}
