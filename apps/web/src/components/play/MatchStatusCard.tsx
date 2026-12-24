'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useNetworkStore } from '@/stores/network.store';
import { RatedChip } from '@/components/game/RatedChip';
import { RatedMismatch } from '@/components/game/RatedMismatch';
import { matchStatus, type GameMode, type LinkState } from '@/utils/matchStatus';

const LINK_COLOR: Record<LinkState, string> = {
  connected: 'var(--green)',
  connecting: 'var(--amber)',
  reconnecting: 'var(--amber)',
  opponent_away: 'var(--amber)',
  lost: 'var(--danger-text)',
};

/** Real mode of the match and, online, the real state of its connection. */
export function MatchStatusCard({ mode }: { mode: GameMode }): React.ReactElement {
  const { t } = useTranslation();
  const status = useNetworkStore((s) => s.status);
  const failure = useNetworkStore((s) => s.failure);
  const opponentAway = useNetworkStore((s) => s.opponentAway);
  const { titleKey, detailKey, link } = matchStatus({ mode, status, failure, opponentAway });
  const color = link ? LINK_COLOR[link] : 'var(--text-3)';

  return (
    <div className="card" style={{ padding: '12px 14px' }} data-testid="match-status">
      <div className="row" style={{ gap: 8 }}>
        <Icon name={link ? 'wifi' : 'bolt'} size={14} style={{ color }} />
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{t(titleKey)}</span>
        <div className="spacer" />
        {mode === 'online' && <RatedChip />}
      </div>
      <div className="t-cap" role={link === 'connected' || link === null ? undefined : 'status'} style={{ marginTop: 6, color: link === 'connected' || link === null ? undefined : color }}>
        {t(detailKey)}
      </div>
      {mode === 'online' && <RatedMismatch />}
    </div>
  );
}
