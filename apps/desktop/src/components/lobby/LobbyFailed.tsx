import React from 'react';
import { Icon } from '../ui';
import type { ConnectionFailure } from '@/types/network.types';

const BODY: Record<ConnectionFailure, string> = {
  config: 'The game server could not be reached to start the connection. Check your network and try again.',
  broker: 'The game server did not respond. Check your network and try again.',
  no_host: 'Nobody answered in this room. Check the code, or ask the host to open the room again.',
};

interface LobbyFailedProps {
  reason: ConnectionFailure;
  roomCode: string;
  onRetry: () => void;
  onLeave: () => void;
}

/** The room cannot be used: says why, keeps the code, and offers Retry. */
export function LobbyFailed({ reason, roomCode, onRetry, onLeave }: LobbyFailedProps): React.ReactElement {
  const noHost = reason === 'no_host';
  return (
    <div className="fade-in" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" role="alert" style={{ padding: 32, textAlign: 'center', maxWidth: 420 }}>
        <div className="t-h2" style={{ marginBottom: 8 }}>{noHost ? 'Room not found or host is away' : 'Could not connect to the room'}</div>
        <div className="t-cap" style={{ marginBottom: 18 }}>{BODY[reason]}</div>
        <div className="t-tag">Room Code</div>
        <div className="t-mono" style={{ fontSize: 20, fontWeight: 700, letterSpacing: '.16em', marginBottom: 22 }}>{roomCode}</div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <button className="btn primary" onClick={onRetry}><Icon name="replay" size={14}/> Retry</button>
          <button className="btn ghost" onClick={onLeave}>{noHost ? 'Back to Join' : 'Leave Room'}</button>
        </div>
      </div>
    </div>
  );
}
