import React from 'react';
import type { ConnectionStatus } from '@/types/network.types';

interface ChipView {
  tone: 'green' | 'amber' | 'red';
  label: string;
}

/** What a transport status means for the player, in the lobby's words. */
export function connectionChip(status: ConnectionStatus): ChipView {
  if (status === 'connected') return { tone: 'green', label: 'Online' };
  if (status === 'disconnected') return { tone: 'amber', label: 'Reconnecting…' };
  if (status === 'error') return { tone: 'red', label: 'Offline' };
  return { tone: 'amber', label: 'Connecting…' };
}

export function ConnectionChip({ status }: { status: ConnectionStatus }): React.ReactElement {
  const { tone, label } = connectionChip(status);
  return (
    <span className={`chip ${tone}`} data-testid="connection-chip">
      {tone === 'green' && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' }}/>}
      {label}
    </span>
  );
}
