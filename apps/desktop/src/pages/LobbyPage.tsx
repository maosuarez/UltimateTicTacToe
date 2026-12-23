import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { Icon, AccountAvatar, Kbd } from '../components/ui';
import { Mark } from '../components/ui/Mark';
import type { Player, ScreenName } from '@ultimate-tricki/types';
import { useNetworkStore } from '../stores/network.store';
import { RatedChip } from '@/components/game/RatedChip';
import { LobbyRated } from '@/components/lobby/LobbyRated';
import { useMatchStore } from '@/stores/matchStore';
import { useChallengeStore } from '@/stores/challenge.store';
import { ChallengeWaiting } from '@/components/challenge/ChallengeWaiting';
import { ConnectionChip } from '@/components/lobby/ConnectionChip';
import { LobbyChat } from '@/components/lobby/LobbyChat';
import { LobbyFailed } from '@/components/lobby/LobbyFailed';
import { LobbyEmpty } from '@/components/lobby/LobbyEmpty';
import { useStartShortcut } from '@/hooks/useStartShortcut';

interface ViewLobbyProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  onReady?: (ready: boolean) => void;
  onStartGame?: () => void;
  /** Reconnects to the same room after a failure. */
  onRetry?: () => void;
  onSendChat?: (code: ChatCode) => void;
  /** Takes back a challenge, or leaves the room of the one accepted. */
  onLeaveChallenge?: () => void;
}

interface SettingRowProps {
  icon: string;
  label: string;
  value: string;
}

/** A side's avatar gradient from the colour the player chose. */
function sideGradient(color: string): string {
  return `linear-gradient(140deg, ${color}, color-mix(in srgb, ${color} 70%, black))`;
}

function SettingRow({ icon, label, value }: SettingRowProps): React.ReactElement {
  return (
    <div className="row" style={{
      padding: '10px 12px', background: 'var(--surface-2)', borderRadius: 8,
      border: '1px solid var(--border)', gap: 10,
    }}>
      <Icon name={icon} size={16} style={{ color: 'var(--text-3)' }}/>
      <div>
        <div className="t-cap">{label}</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>{value}</div>
      </div>
      <div className="spacer"/>
    </div>
  );
}

export function ViewLobby({ navigate, blueColor, redColor, onReady, onStartGame, onRetry, onSendChat, onLeaveChallenge }: ViewLobbyProps): React.ReactElement {
  const { t } = useTranslation();
  const { roomCode, players, isHost, phase, status, mySide, myName, myPlayerId, myUserId, opponentUserId, isPublic, autoStart, failure, reset: resetNetwork } = useNetworkStore();
  const leaveLobby = useMatchStore((s) => s.leaveLobby);
  const challenging = useChallengeStore((s) => s.outgoing !== null || s.joining !== null);
  const [copied, setCopied] = React.useState(false);

  const myPlayer = players.find(p => p.playerId === myPlayerId);
  const isReady = myPlayer?.ready ?? false;
  // The host has no ready button: starting the match is how they say it.
  const allReady = players.length >= 2 && players.every(p => p.isHost || p.ready);
  const online = status === 'connected';
  const canStart = !isPublic && isHost && allReady && online && roomCode !== null;
  useStartShortcut(canStart && failure === null, () => onStartGame?.());

  React.useEffect(() => {
    if (phase === 'playing') navigate('game');
  }, [phase, navigate]);

  const copyCode = () => {
    if (!roomCode) return;
    void navigator.clipboard.writeText(roomCode).then(() => {
      setCopied(true);
      const timer = window.setTimeout(() => setCopied(false), 2000);
      return timer;
    });
  };

  const handleLeaveLobby = () => {
    leaveLobby();
    resetNetwork();
    navigate('home');
  };

  const isConnecting = status === 'connecting' || status === 'idle';
  const isInLobby = roomCode !== null;

  if (isInLobby && failure !== null) {
    return (
      <LobbyFailed
        reason={failure}
        roomCode={roomCode}
        onRetry={() => onRetry?.()}
        onLeave={autoStart && onLeaveChallenge ? onLeaveChallenge : () => { const back = failure === 'no_host' ? 'join' : 'home'; leaveLobby(); resetNetwork(); navigate(back); }}
      />
    );
  }

  if ((autoStart || (challenging && !isInLobby)) && onLeaveChallenge) return <ChallengeWaiting onLeave={onLeaveChallenge} />;
  if (!isInLobby) return <LobbyEmpty navigate={navigate} />;

  return (
    <div className="fade-in" style={{ padding: 28, display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, height: '100%', overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, overflow: 'auto', minHeight: 0 }}>
        <div>
          {/* Top bar: room code + leave button in same row */}
          <div className="row" style={{ marginBottom: 12, gap: 12 }}>
            {roomCode ? (
              <div className="card" style={{ padding: '10px 14px', display: 'flex', gap: 14, alignItems: 'center' }}>
                <div>
                  <div className="t-tag">{t('lobby.roomCode')}</div>
                  <div className="t-mono" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '.16em' }}>{roomCode}</div>
                </div>
                <button
                  className="btn sm"
                  title={copied ? t('lobby.copiedTitle') : t('lobby.copyCode')}
                  aria-label={copied ? t('lobby.copiedLabel') : t('lobby.copyCodeLabel')}
                  onClick={copyCode}
                  style={{ minWidth: 80, transition: 'color 150ms ease-out' }}
                >
                  {copied ? (
                    <><Icon name="check" size={14}/> {t('lobby.copied')}</>
                  ) : (
                    <Icon name="copy" size={14}/>
                  )}
                </button>
              </div>
            ) : (
              <div />
            )}

            <div className="spacer" />

            <button
              className="btn danger sm"
              aria-label={t('lobby.leaveLabel')}
              onClick={handleLeaveLobby}
            >
              <Icon name="x" size={14}/> {t('lobby.leaveRoom')}
            </button>
          </div>

          {/* Title + status chips + host/ready controls */}
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div>
              <h1 className="t-h1" style={{ marginBottom: 4 }}>
                {isConnecting ? t('lobby.connectingToRoom') : t('lobby.roomOf', { name: myName })}
              </h1>
              <div className="row" style={{ gap: 8 }}>
                <ConnectionChip status={status} />
                <span className="chip"><Icon name={isPublic ? 'globe' : 'lock'} size={11}/> {isPublic ? t('lobby.public') : t('lobby.private')}</span>
                <RatedChip />
                {mySide && (
                  <span className="chip"><Icon name="user" size={11}/> {t('lobby.playingAs', { side: mySide })}</span>
                )}
              </div>
              <LobbyRated />
            </div>
            <div className="spacer" />
            {!isPublic && !isHost && (
              <button
                className={`btn${isReady ? '' : ' primary'}`}
                disabled={!online}
                onClick={() => onReady?.(!isReady)}
              >
                {isReady ? t('lobby.notReady') : t('lobby.ready')}
              </button>
            )}
            {!isPublic && isHost && (
              <button
                className="btn primary lg"
                disabled={!allReady || !online}
                onClick={() => onStartGame?.()}
              >
                <Icon name="play" size={14}/> {t('lobby.startMatch')} <Kbd>Enter</Kbd>
              </button>
            )}
            {isPublic && (
              <span className="chip amber">{t('lobby.waitingForOpponentToStart')}</span>
            )}
          </div>
        </div>

        {/* Players */}
        <div className="card" style={{ padding: 18 }}>
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="t-h2">{t('lobby.players')}</div>
            <span className="chip">{players.length} / 2</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {players.map((p) => (
              <div key={p.playerId} className="row" style={{
                padding: '12px 14px', borderRadius: 10,
                background: p.playerId === myPlayerId ? 'rgba(59,130,246,.05)' : 'var(--surface-2)',
                border: p.playerId === myPlayerId ? '1px solid rgba(59,130,246,.25)' : '1px solid var(--border)',
              }}>
                <AccountAvatar name={p.name} userId={p.userId ?? (p.playerId === myPlayerId ? myUserId : opponentUserId)} size={36} status={online ? 'online' : undefined}
                        gradient={p.side === 'X' ? sideGradient(blueColor) :
                                  p.side === 'O' ? sideGradient(redColor) :
                                  'linear-gradient(140deg,#71717A,#3F3F46)'} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <b style={{ fontSize: 14 }}>{p.name}</b>
                    {p.playerId === myPlayerId && <span className="chip" style={{ fontSize: 9 }}>{t('lobby.you')}</span>}
                    {p.isHost && <span className="chip amber"><Icon name="crown" size={11}/> {t('lobby.host')}</span>}
                  </div>
                  <div className="t-cap t-mono">{p.elo > 0 ? `ELO ${p.elo}` : '—'}</div>
                </div>
                <div className="spacer" />
                {p.side && (
                  <div style={{
                    width: 28, height: 28, borderRadius: 6,
                    background: p.side === 'X' ? 'rgba(59,130,246,.15)' : 'rgba(239,68,68,.15)',
                    display: 'grid', placeItems: 'center',
                  }}>
                    <Mark player={p.side as Player} size={20} blue={blueColor} red={redColor} />
                  </div>
                )}
                {p.ready
                  ? <span className="chip green"><Icon name="check" size={11}/> {t('lobby.readyChip')}</span>
                  : <span className="chip">{t('lobby.waiting')}</span>}
              </div>
            ))}
            {players.length < 2 && (
              <div className="row" style={{
                padding: '12px 14px', borderRadius: 10,
                border: '1px dashed var(--border-hi)',
                color: 'var(--text-3)', justifyContent: 'center', gap: 8,
              }}>
                <Icon name="plus" size={14}/> <span style={{ fontSize: 13 }}>{t('lobby.waitingForOpponent')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Match settings */}
        <div className="card" style={{ padding: 18 }}>
          <div className="t-h2" style={{ marginBottom: 14 }}>{t('lobby.matchSettings')}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            <SettingRow icon={isPublic ? 'globe' : 'lock'} label={t('lobby.privacy')} value={isPublic ? t('lobby.publicList') : t('lobby.inviteOnly')} />
            <SettingRow icon="gamepad" label={t('lobby.mode')} value={isPublic ? t('lobby.onlinePublic') : t('lobby.onlinePrivate')} />
          </div>
        </div>
      </div>

      <LobbyChat status={status} onSend={(code) => onSendChat?.(code)} />
    </div>
  );
}
