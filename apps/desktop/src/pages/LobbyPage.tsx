import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar, Kbd } from '../components/ui';
import { Mark } from '../components/ui/Mark';
import type { Player, ScreenName } from '@ultimate-tricki/types';
import { useNetworkStore } from '../stores/network.store';
import { RatedChip } from '@/components/game/RatedChip';
import { LobbyRated } from '@/components/lobby/LobbyRated';
import { useMatchStore } from '@/stores/matchStore';
import { ConnectionChip, connectionChip } from '@/components/lobby/ConnectionChip';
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
  onSendChat?: (text: string) => void;
}

interface ChatEventData {
  t?: string;
  kind: 'sys' | 'msg';
  txt: string;
  who?: string;
}

function ChatEvent({ ev }: { ev: ChatEventData }): React.ReactElement {
  if (ev.kind === 'sys') {
    return (
      <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0', borderBottom: '1px dashed var(--border)' }}>
        {ev.txt}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <Avatar name={ev.who ?? '?'} size={24} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
          <b style={{ color: 'var(--text-2)' }}>{ev.who}</b> · {ev.t}
        </div>
        <div style={{ fontSize: 13 }}>{ev.txt}</div>
      </div>
    </div>
  );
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

export function ViewLobby({ navigate, blueColor, redColor, onReady, onStartGame, onRetry, onSendChat }: ViewLobbyProps): React.ReactElement {
  const { t } = useTranslation();
  const { roomCode, players, isHost, phase, chatItems, status, mySide, myName, myPlayerId, isPublic, failure, reset: resetNetwork } = useNetworkStore();
  const leaveLobby = useMatchStore((s) => s.leaveLobby);
  const [chatInput, setChatInput] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const chatRef = React.useRef<HTMLDivElement>(null);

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

  React.useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [chatItems]);

  const handleSendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    onSendChat?.(text);
    setChatInput('');
  };

  const handleChatKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSendChat();
  };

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

  const chatEvents: ChatEventData[] = chatItems.map(item => ({
    kind: item.kind,
    txt: item.text,
    who: item.kind === 'msg' ? item.from : undefined,
    t: item.t,
  }));

  if (isInLobby && failure !== null) {
    return (
      <LobbyFailed
        reason={failure}
        roomCode={roomCode}
        onRetry={() => onRetry?.()}
        onLeave={() => { const back = failure === 'no_host' ? 'join' : 'home'; leaveLobby(); resetNetwork(); navigate(back); }}
      />
    );
  }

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
                  <div className="t-tag">Room Code</div>
                  <div className="t-mono" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '.16em' }}>{roomCode}</div>
                </div>
                <button
                  className="btn sm"
                  title={copied ? 'Copied' : 'Copy code'}
                  aria-label={copied ? 'Room code copied to clipboard' : 'Copy room code'}
                  onClick={copyCode}
                  style={{ minWidth: 80, transition: 'color 150ms ease-out' }}
                >
                  {copied ? (
                    <><Icon name="check" size={14}/> Copied!</>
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
              aria-label="Leave room and return to home"
              onClick={handleLeaveLobby}
            >
              <Icon name="x" size={14}/> Leave Room
            </button>
          </div>

          {/* Title + status chips + host/ready controls */}
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div>
              <h1 className="t-h1" style={{ marginBottom: 4 }}>
                {isConnecting ? 'Connecting to room…' : `${myName}'s Room`}
              </h1>
              <div className="row" style={{ gap: 8 }}>
                <ConnectionChip status={status} />
                <span className="chip"><Icon name={isPublic ? 'globe' : 'lock'} size={11}/> {isPublic ? 'Public' : 'Private'}</span>
                <RatedChip />
                {mySide && (
                  <span className="chip"><Icon name="user" size={11}/> Playing as {mySide}</span>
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
                {isReady ? 'Not Ready' : 'Ready'}
              </button>
            )}
            {!isPublic && isHost && (
              <button
                className="btn primary lg"
                disabled={!allReady || !online}
                onClick={() => onStartGame?.()}
              >
                <Icon name="play" size={14}/> Start Match <Kbd>Enter</Kbd>
              </button>
            )}
            {isPublic && (
              <span className="chip amber">Waiting for opponent to start…</span>
            )}
          </div>
        </div>

        {/* Players */}
        <div className="card" style={{ padding: 18 }}>
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="t-h2">Players</div>
            <span className="chip">{players.length} / 2</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {players.map((p) => (
              <div key={p.playerId} className="row" style={{
                padding: '12px 14px', borderRadius: 10,
                background: p.playerId === myPlayerId ? 'rgba(59,130,246,.05)' : 'var(--surface-2)',
                border: p.playerId === myPlayerId ? '1px solid rgba(59,130,246,.25)' : '1px solid var(--border)',
              }}>
                <Avatar name={p.name} size={36} status={online ? 'online' : undefined}
                        gradient={p.side === 'X' ? sideGradient(blueColor) :
                                  p.side === 'O' ? sideGradient(redColor) :
                                  'linear-gradient(140deg,#71717A,#3F3F46)'} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <b style={{ fontSize: 14 }}>{p.name}</b>
                    {p.playerId === myPlayerId && <span className="chip" style={{ fontSize: 9 }}>YOU</span>}
                    {p.isHost && <span className="chip amber"><Icon name="crown" size={11}/> HOST</span>}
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
                  ? <span className="chip green"><Icon name="check" size={11}/> READY</span>
                  : <span className="chip">waiting</span>}
              </div>
            ))}
            {players.length < 2 && (
              <div className="row" style={{
                padding: '12px 14px', borderRadius: 10,
                border: '1px dashed var(--border-hi)',
                color: 'var(--text-3)', justifyContent: 'center', gap: 8,
              }}>
                <Icon name="plus" size={14}/> <span style={{ fontSize: 13 }}>Waiting for opponent…</span>
              </div>
            )}
          </div>
        </div>

        {/* Match settings */}
        <div className="card" style={{ padding: 18 }}>
          <div className="t-h2" style={{ marginBottom: 14 }}>Match Settings</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            <SettingRow icon={isPublic ? 'globe' : 'lock'} label="Privacy" value={isPublic ? 'Public · public room list' : 'Private · invite only'} />
            <SettingRow icon="gamepad" label="Mode" value={isPublic ? 'Online · Public' : 'Online · Private'} />
          </div>
        </div>
      </div>

      {/* Chat */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div className="row" style={{ padding: '14px 14px 8px' }}>
          <div className="t-h3">Room Chat</div>
          <div className="spacer"/>
          <span className={`chip ${connectionChip(status).tone}`}>{connectionChip(status).label.toLowerCase()}</span>
        </div>
        <div ref={chatRef} style={{ flex: 1, padding: 14, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {chatEvents.length === 0 && (
            <div className="t-cap" style={{ textAlign: 'center', color: 'var(--text-3)' }}>
              {isConnecting ? 'Connecting…' : 'No messages yet'}
            </div>
          )}
          {chatEvents.map((ev, i) => <ChatEvent key={i} ev={ev} />)}
        </div>
        <div style={{ borderTop: '1px solid var(--border)', padding: 10, display: 'flex', gap: 6 }}>
          <input
            className="input"
            placeholder="Type a message..."
            aria-label={t('a11y.chatMessage')}
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            onKeyDown={handleChatKey}
            style={{ padding: '7px 10px', fontSize: 12 }}
            disabled={status !== 'connected'}
          />
          <button className="btn icon ghost" aria-label={t('a11y.sendMessage')} onClick={handleSendChat} disabled={status !== 'connected'}>
            <Icon name="send" size={14}/>
          </button>
        </div>
      </div>
    </div>
  );
}
