'use client';

import type { FC } from 'react';
import type { Player } from '@ultimate-tricki/types';
import { Avatar } from '@/components/ui';

interface ResultPlayerCardProps {
  name: string;
  captures: number;
  side: Player;
  win: boolean;
  blueColor: string;
  redColor: string;
}

export const ResultPlayerCard: FC<ResultPlayerCardProps> = ({ name, captures, side, win, blueColor, redColor }) => {
  const gradient =
    side === 'X'
      ? `linear-gradient(140deg,${blueColor},#2563EB)`
      : `linear-gradient(140deg,${redColor},#DC2626)`;
  return (
    <div
      data-testid={`result-player-${side}`}
      style={{
        background: 'var(--surface-2)',
        border: '1px solid var(--border)',
        borderRadius: 10,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        boxShadow: win ? '0 0 0 2px var(--green)' : undefined,
      }}
    >
      <Avatar name={name} size={36} gradient={gradient} status="online" />
      <div style={{ fontSize: 12.5, fontWeight: 700, textAlign: 'center' }}>{name}</div>
      {win && (
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--green)', letterSpacing: '0.05em' }}>
          WINNER
        </div>
      )}
      <div style={{ fontSize: 11.5, color: 'var(--text-3)' }}>{captures} boards</div>
    </div>
  );
};

interface ResultStatProps {
  label: string;
  value: string;
}

export const ResultStat: FC<ResultStatProps> = ({ label, value }) => (
  <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 6px', textAlign: 'center' }}>
    <div style={{ fontSize: 15, fontWeight: 700 }}>{value}</div>
    <div className="t-cap" style={{ fontSize: 10, marginTop: 2 }}>{label}</div>
  </div>
);
