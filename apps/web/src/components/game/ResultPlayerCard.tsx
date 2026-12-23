'use client';

import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { BotTier } from '@ultimate-tricki/ui/avatars';
import type { Player } from '@ultimate-tricki/types';
import { AccountAvatar } from '@/components/ui';

interface ResultPlayerCardProps {
  name: string;
  userId?: string | null;
  captures: number;
  side: Player;
  win: boolean;
  blueColor: string;
  redColor: string;
  /** Explicit AI difficulty tier for this side (web has no AI opponent mode of its own,
   * but this keeps parity with desktop; Avatar still falls back to matching `name`
   * against known bot display names for matches synced from desktop). */
  botTier?: BotTier;
}

export const ResultPlayerCard: FC<ResultPlayerCardProps> = ({ name, userId, captures, side, win, blueColor, redColor, botTier }) => {
  const { t } = useTranslation();
  const gradient =
    side === 'X'
      ? `linear-gradient(140deg,${blueColor},color-mix(in srgb, ${blueColor} 75%, black))`
      : `linear-gradient(140deg,${redColor},color-mix(in srgb, ${redColor} 75%, black))`;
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
        minWidth: 0,
        boxShadow: win ? '0 0 0 2px var(--green)' : undefined,
      }}
    >
      <AccountAvatar name={name} userId={userId} size={36} gradient={gradient} status="online" botTier={botTier} />
      <div title={name} style={{ fontSize: 12.5, fontWeight: 700, textAlign: 'center', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
      {win && (
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--green-text)', letterSpacing: '0.05em' }}>
          {t('result.winner')}
        </div>
      )}
      <div style={{ fontSize: 11.5, color: 'var(--text-3)' }}>{t('play.boards', { count: captures })}</div>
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
