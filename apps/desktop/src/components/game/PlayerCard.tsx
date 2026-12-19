import React from 'react';
import type { BotTier } from '@ultimate-tricki/ui/avatars';
import { Avatar } from '../ui';

interface PlayerCardProps {
  name: string;
  elo?: number;
  country: string;
  color: string;
  side: 'X' | 'O';
  timeLabel: string;
  active: boolean;
  captures: number;
  isYou?: boolean;
  botTier?: BotTier;
  /** Where this player plays from, shown under the name when there is no rating. */
  place?: string;
}

export function PlayerCard({ name, elo, country, color, side, timeLabel, active, captures, isYou, botTier, place = 'Local' }: PlayerCardProps): React.ReactElement {
  return (
    <div className="card" style={{
      padding: 12,
      border: active ? `1px solid ${color}` : '1px solid var(--border)',
      boxShadow: active
        ? `0 0 0 1px ${color}, 0 0 20px ${color === 'var(--blue)' ? 'rgba(59,130,246,.2)' : color === 'var(--red)' ? 'rgba(239,68,68,.2)' : 'rgba(0,0,0,.2)'}`
        : 'none',
      transition: 'all var(--t-base) var(--ease)',
      position: 'relative',
    }}>
      <div className="row" style={{ gap: 10 }}>
        <div style={{ position: 'relative' }}>
          <Avatar name={name} size={40} square status="online" botTier={botTier}
                  gradient={side === 'X' ? 'linear-gradient(140deg,#3B82F6,#1D4ED8)' : 'linear-gradient(140deg,#EF4444,#B91C1C)'} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{name}</span>
            {isYou && <span className="chip" style={{ padding: '1px 6px', fontSize: 9 }}>YOU</span>}
          </div>
          <div className="t-cap t-mono">{elo !== undefined ? `ELO ${elo} · ${country}` : `— ${place}`}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="t-mono" style={{
            fontSize: 22, fontWeight: 700, letterSpacing: '-.01em',
            color: active ? color : 'var(--text-2)',
          }}>{timeLabel}</div>
          <div className="t-cap" style={{ textAlign: 'right' }}>{captures} boards</div>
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
