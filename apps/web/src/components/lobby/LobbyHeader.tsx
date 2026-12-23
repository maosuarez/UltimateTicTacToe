'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Kbd } from '@/components/ui';
import { useNetworkStore } from '@/stores/network.store';
import { RatedChip } from '@/components/game/RatedChip';
import { LobbyRated } from './LobbyRated';

interface LobbyHeaderProps {
  online: boolean;
  onReady: (ready: boolean) => void;
  onStart: () => void;
  onLeave: () => void;
}

function ConnectionChip(): React.ReactElement {
  const { t } = useTranslation();
  const status = useNetworkStore((s) => s.status);
  if (status === 'connected') {
    return (
      <span className="chip green">
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' }} /> {t('lobby.online')}
      </span>
    );
  }
  return <span className="chip amber">{t(status === 'disconnected' ? 'lobby.reconnecting' : 'lobby.connecting')}</span>;
}

export function LobbyHeader({ online, onReady, onStart, onLeave }: LobbyHeaderProps): React.ReactElement {
  const { t } = useTranslation();
  const { roomCode, players, isHost, status, mySide, myName, myPlayerId, isPublic, listingFailed } = useNetworkStore();
  const [copied, setCopied] = useState(false);

  const isReady = players.find((p) => p.playerId === myPlayerId)?.ready ?? false;
  // The host has no ready button: starting the match is how they say it.
  const allReady = players.length >= 2 && players.every((p) => p.isHost || p.ready);
  const isConnecting = status === 'connecting' || status === 'idle';

  const copyCode = (): void => {
    if (!roomCode) return;
    void navigator.clipboard.writeText(roomCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div>
      <div className="row wrap lobby-top" style={{ marginBottom: 12, gap: 12 }}>
        <div className="card" style={{ padding: '10px 14px', display: 'flex', gap: 14, alignItems: 'center' }}>
          <div>
            <div className="t-tag">{t('lobby.roomCode')}</div>
            <div className="t-mono" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '.16em' }}>{roomCode}</div>
          </div>
          <button className="btn sm" title={copied ? t('lobby.copied') : t('lobby.copyCode')} onClick={copyCode} style={{ minWidth: 80 }}>
            {copied ? <><Icon name="check" size={14} /> {t('lobby.copied')}</> : <Icon name="copy" size={14} />}
          </button>
        </div>
        <div className="spacer" />
        <button className="btn danger sm" aria-label={t('lobby.leaveRoom')} onClick={onLeave}><Icon name="x" size={14} /> <span className="wide-only">{t('lobby.leaveRoom')}</span></button>
      </div>

      <div className="row wrap" style={{ alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <h1 className="t-h1" style={{ marginBottom: 4 }}>
            {isConnecting ? t('lobby.connectingToRoom') : t('lobby.roomOf', { name: myName })}
          </h1>
          <div className="row wrap" style={{ gap: 8 }}>
            <ConnectionChip />
            <span className="chip"><Icon name={isPublic ? 'globe' : 'lock'} size={11} /> {isPublic ? t('lobby.public') : t('lobby.private')}</span>
            <RatedChip />
            {mySide && <span className="chip"><Icon name="user" size={11} /> {t('lobby.playingAs', { side: mySide })}</span>}
          </div>
          <LobbyRated />
        </div>
        <div className="spacer" />
        {!isPublic && !isHost && (
          <button className={`btn lobby-action${isReady ? '' : ' primary'}`} disabled={!online} onClick={() => onReady(!isReady)}>
            {isReady ? t('lobby.notReady') : t('lobby.ready')}
          </button>
        )}
        {!isPublic && isHost && (
          <button className="btn primary lg lobby-action" disabled={!allReady || !online} onClick={onStart}>
            <Icon name="play" size={14} /> {t('lobby.startMatch')} <Kbd>Enter</Kbd>
          </button>
        )}
        {isPublic && online && <span className="chip amber">{t('lobby.waitingForOpponentToStart')}</span>}
      </div>

      {listingFailed && (
        <div role="status" className="card" style={{ marginTop: 12, padding: '10px 14px', fontSize: 13, color: 'var(--amber-text)' }}>
          {t('lobby.notListed')}
        </div>
      )}
    </div>
  );
}
