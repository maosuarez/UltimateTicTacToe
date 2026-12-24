'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ConnectionStatus } from '@/types/network.types';

interface ChipView {
  tone: 'green' | 'amber' | 'red';
  labelKey: string;
}

/** What a transport status means for the player, in the lobby's words. */
export function connectionChip(status: ConnectionStatus): ChipView {
  if (status === 'connected') return { tone: 'green', labelKey: 'connection.online' };
  if (status === 'disconnected') return { tone: 'amber', labelKey: 'connection.reconnecting' };
  if (status === 'error') return { tone: 'red', labelKey: 'connection.offline' };
  return { tone: 'amber', labelKey: 'connection.connecting' };
}

export function ConnectionChip({ status }: { status: ConnectionStatus }): React.ReactElement {
  const { t } = useTranslation();
  const { tone, labelKey } = connectionChip(status);
  return (
    <span className={`chip ${tone}`} data-testid="connection-chip">
      {tone === 'green' && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' }}/>}
      {t(labelKey)}
    </span>
  );
}
