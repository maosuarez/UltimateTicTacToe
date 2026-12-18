'use client';

import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import type { ConnectionFailure } from '@/types/network.types';

const BODY_KEY = {
  config: 'lobby.failedConfig',
  broker: 'lobby.failedBroker',
  no_host: 'lobby.noHostBody',
} as const satisfies Record<ConnectionFailure, string>;

interface LobbyFailedProps {
  reason: ConnectionFailure;
  roomCode: string;
  onRetry: () => void;
  onLeave: () => void;
}

export function LobbyFailed({ reason, roomCode, onRetry, onLeave }: LobbyFailedProps): React.ReactElement {
  const { t } = useTranslation();
  const noHost = reason === 'no_host';

  return (
    <div className="fade-in" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" role="alert" style={{ padding: 32, textAlign: 'center', maxWidth: 420 }}>
        <div className="t-h2" style={{ marginBottom: 8 }}>{t(noHost ? 'lobby.noHostTitle' : 'lobby.failedTitle')}</div>
        <div className="t-cap" style={{ marginBottom: 18 }}>{t(BODY_KEY[reason])}</div>
        <div className="t-tag">{t('lobby.roomCode')}</div>
        <div className="t-mono" style={{ fontSize: 20, fontWeight: 700, letterSpacing: '.16em', marginBottom: 22 }}>{roomCode}</div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <button className="btn primary" onClick={onRetry}><Icon name="replay" size={14} /> {t('common.retry')}</button>
          <button className="btn ghost" onClick={onLeave}>{t(noHost ? 'lobby.backToJoin' : 'lobby.leaveRoom')}</button>
        </div>
      </div>
    </div>
  );
}
