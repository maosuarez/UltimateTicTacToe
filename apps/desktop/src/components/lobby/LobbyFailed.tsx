import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../ui';
import type { ConnectionFailure } from '@/types/network.types';

const BODY_KEY: Record<ConnectionFailure, string> = {
  config: 'lobby.failedConfig',
  broker: 'lobby.failedBroker',
  no_host: 'lobby.noHostBody',
  self: 'lobby.selfBody',
  busy: 'lobby.busyBody',
};

const TITLE_KEY = {
  config: 'lobby.failedTitle',
  broker: 'lobby.failedTitle',
  no_host: 'lobby.noHostTitle',
  self: 'lobby.selfTitle',
  busy: 'lobby.busyTitle',
} as const satisfies Record<ConnectionFailure, string>;

interface LobbyFailedProps {
  reason: ConnectionFailure;
  roomCode: string;
  onRetry: () => void;
  onLeave: () => void;
}

/** The room cannot be used: says why, keeps the code, and offers Retry. */
export function LobbyFailed({ reason, roomCode, onRetry, onLeave }: LobbyFailedProps): React.ReactElement {
  const { t } = useTranslation();
  // Trying again cannot change these.
  const final = reason === 'self' || reason === 'busy';
  const toJoin = final || reason === 'no_host';
  return (
    <div className="fade-in" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" role="alert" style={{ padding: 32, textAlign: 'center', maxWidth: 420 }}>
        <h1 className="t-h2" style={{ marginBottom: 8 }}>{t(TITLE_KEY[reason])}</h1>
        <div className="t-cap" style={{ marginBottom: 18 }}>{t(BODY_KEY[reason])}</div>
        <div className="t-tag">{t('lobby.roomCode')}</div>
        <div className="t-mono" style={{ fontSize: 20, fontWeight: 700, letterSpacing: '.16em', marginBottom: 22 }}>{roomCode}</div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          {!final && <button className="btn primary" onClick={onRetry}><Icon name="replay" size={14}/> {t('common.retry')}</button>}
          <button className={`btn ${final ? 'primary' : 'ghost'}`} onClick={onLeave}>{toJoin ? t('lobby.backToJoin') : t('lobby.leaveRoom')}</button>
        </div>
      </div>
    </div>
  );
}
