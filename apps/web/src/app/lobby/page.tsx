'use client';

// Mirrors apps/desktop/src/pages/LobbyPage.tsx (ViewLobby): the signature
// ping-pong idle animation when no room is active, then room code / players /
// ready-start / chat once one is. Like desktop, hands off to the dedicated
// match view (/play) once phase becomes 'playing'.

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar, Kbd } from '@/components/ui';
import { useNetworkStore } from '@/stores/network.store';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { Mark } from '@/components/game/Mark';
import type { Player } from '@ultimate-tricki/types';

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

export default function LobbyPage(): React.ReactElement | null {
  const { t } = useTranslation();
  const router = useRouter();
  const { roomCode, players, isHost, phase, chatItems, status, mySide, myName, myPlayerId, isPublic } = useNetworkStore();
  const { sendReady, sendStartGame, sendChat, cleanupRoom, reset } = useOnlineGame(() => router.push('/play'));
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);

  const myPlayer = players.find((p) => p.playerId === myPlayerId);
  const isReady = myPlayer?.ready ?? false;
  const allReady = players.length >= 2 && players.every((p) => p.ready);

  useEffect(() => {
    if (phase === 'playing') router.push('/play');
  }, [phase, router]);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [chatItems]);

  const handleSendChat = (): void => {
    const text = chatInput.trim();
    if (!text) return;
    sendChat(text);
    setChatInput('');
  };

  const copyCode = (): void => {
    if (!roomCode) return;
    void navigator.clipboard.writeText(roomCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleLeave = (): void => {
    cleanupRoom();
    reset();
    router.push('/');
  };

  const isConnecting = status === 'connecting' || status === 'idle';
  const isInLobby = roomCode !== null;

  const chatEvents: ChatEventData[] = chatItems.map((item) => ({
    kind: item.kind,
    txt: item.text,
    who: item.kind === 'msg' ? item.from : undefined,
    t: item.t,
  }));

  // Active match now lives at /play (see the redirect effect above) — mirrors
  // desktop's LobbyPage navigating to GamePage once phase becomes 'playing'.
  if (phase === 'playing') {
    return null;
  }

  if (!isInLobby) {
    const lobbyIdleKeyframes = `
      @keyframes piece-enter-l {
        from { opacity: 0; transform: translateX(-18px) scale(.7); }
        to   { opacity: 1; transform: none; }
      }
      @keyframes piece-enter-r {
        from { opacity: 0; transform: translateX(18px) scale(.7); }
        to   { opacity: 1; transform: none; }
      }
      @keyframes ping-ball {
        0%   { opacity: 1; transform: translate(0px,    0px); }
        25%  { opacity: 1; transform: translate(66px,  -32px); }
        50%  { opacity: 1; transform: translate(132px,  0px); }
        75%  { opacity: 1; transform: translate(66px,  -32px); }
        100% { opacity: 1; transform: translate(0px,    0px); }
      }
      @keyframes x-react {
        0%          { transform: scale(1.22); }
        10%         { transform: scale(1);    }
        35%, 65%    { transform: scale(.88); opacity: .5; }
        90%         { transform: scale(1);   opacity: 1; }
        100%        { transform: scale(1.22); }
      }
      @keyframes o-react {
        0%,  40%    { transform: scale(.88); opacity: .5; }
        50%         { transform: scale(1.22); opacity: 1; }
        60%         { transform: scale(1);   opacity: 1; }
        90%, 100%   { transform: scale(.88); opacity: .5; }
      }
      @media (prefers-reduced-motion: reduce) {
        .lobby-ping * { animation: none !important; }
      }
    `;

    const DUR = 2.2;

    return (
      <div className="fade-in" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <style dangerouslySetInnerHTML={{ __html: lobbyIdleKeyframes }} />
        <div className="card" style={{ padding: '44px 40px 40px', textAlign: 'center', maxWidth: 420 }}>
          <div className="lobby-ping" style={{ position: 'relative', width: 180, height: 80, margin: '0 auto 28px' }}>
            <div style={{
              position: 'absolute', left: 4, top: '50%', marginTop: -20, width: 40, height: 40,
              animation: `piece-enter-l .4s cubic-bezier(.34,1.56,.64,1) .1s both, x-react ${DUR}s ease-in-out .9s infinite`,
            }}>
              <svg width={40} height={40} viewBox="0 0 40 40" fill="none">
                <line x1="8" y1="8" x2="32" y2="32" stroke="var(--blue,#3B82F6)" strokeWidth="3.5" strokeLinecap="round" />
                <line x1="32" y1="8" x2="8" y2="32" stroke="var(--blue,#3B82F6)" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
            </div>
            <div style={{
              position: 'absolute', right: 4, top: '50%', marginTop: -20, width: 40, height: 40,
              animation: `piece-enter-r .4s cubic-bezier(.34,1.56,.64,1) .2s both, o-react ${DUR}s ease-in-out .9s infinite`,
            }}>
              <svg width={40} height={40} viewBox="0 0 40 40" fill="none">
                <circle cx="20" cy="20" r="12" stroke="var(--red,#EF4444)" strokeWidth="3.5" fill="none" />
              </svg>
            </div>
            <div style={{
              position: 'absolute', left: 19, top: '50%', marginTop: -5, width: 10, height: 10, borderRadius: '50%',
              background: 'var(--text-2,#A1A1AA)', boxShadow: '0 0 6px rgba(255,255,255,.28)', opacity: 0,
              animation: `ping-ball ${DUR}s cubic-bezier(.45,.05,.55,.95) .9s infinite`,
            }} />
          </div>

          <div className="t-h2" style={{ marginBottom: 8 }}>{t('lobby.matchAboutToBegin')}</div>
          <div className="t-cap" style={{ marginBottom: 24, maxWidth: 320, marginInline: 'auto' }}>
            {t('lobby.createOrJoinHint')}
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="btn primary" onClick={() => router.push('/create')}>{t('nav.createGame')}</button>
            <button className="btn ghost" onClick={() => router.push('/join')}>{t('lobby.enterCode')}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in" style={{ padding: 28, display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, height: '100%', overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, overflow: 'auto', minHeight: 0 }}>
        <div>
          <div className="row" style={{ marginBottom: 12, gap: 12 }}>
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
            <button className="btn danger sm" onClick={handleLeave}><Icon name="x" size={14} /> {t('lobby.leaveRoom')}</button>
          </div>

          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div>
              <div className="t-h1" style={{ marginBottom: 4 }}>
                {isConnecting ? t('lobby.connectingToRoom') : t('lobby.roomOf', { name: myName })}
              </div>
              <div className="row" style={{ gap: 8 }}>
                {isConnecting ? (
                  <span className="chip amber">{t('lobby.connecting')}</span>
                ) : (
                  <span className="chip green"><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' }} /> {t('lobby.online')}</span>
                )}
                <span className="chip"><Icon name={isPublic ? 'globe' : 'lock'} size={11} /> {isPublic ? t('lobby.public') : t('lobby.private')}</span>
                {mySide && <span className="chip"><Icon name="user" size={11} /> {t('lobby.playingAs', { side: mySide })}</span>}
              </div>
            </div>
            <div className="spacer" />
            {!isPublic && !isHost && (
              <button className={`btn${isReady ? '' : ' primary'}`} onClick={() => sendReady(!isReady)}>
                {isReady ? t('lobby.notReady') : t('lobby.ready')}
              </button>
            )}
            {!isPublic && isHost && (
              <button className="btn primary lg" disabled={!allReady} onClick={sendStartGame}>
                <Icon name="play" size={14} /> {t('lobby.startMatch')} <Kbd>Enter</Kbd>
              </button>
            )}
            {isPublic && <span className="chip amber">{t('lobby.waitingForOpponentToStart')}</span>}
          </div>
        </div>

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
                <Avatar name={p.name} size={36} status="online"
                  gradient={p.side === 'X'
                    ? 'linear-gradient(140deg,var(--blue),color-mix(in srgb, var(--blue) 75%, black))'
                    : p.side === 'O'
                      ? 'linear-gradient(140deg,var(--red),color-mix(in srgb, var(--red) 75%, black))'
                      : 'linear-gradient(140deg,#71717A,#3F3F46)'} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <b style={{ fontSize: 14 }}>{p.name}</b>
                    {p.playerId === myPlayerId && <span className="chip" style={{ fontSize: 9 }}>{t('lobby.you')}</span>}
                    {p.isHost && <span className="chip amber"><Icon name="crown" size={11} /> {t('lobby.host')}</span>}
                  </div>
                  <div className="t-cap t-mono">{p.elo > 0 ? `ELO ${p.elo}` : '—'}</div>
                </div>
                <div className="spacer" />
                {p.side && (
                  <div style={{ width: 28, height: 28, borderRadius: 6, background: p.side === 'X' ? 'rgba(59,130,246,.15)' : 'rgba(239,68,68,.15)', display: 'grid', placeItems: 'center' }}>
                    <Mark player={p.side as Player} size={20} blue="var(--blue)" red="var(--red)" />
                  </div>
                )}
                {p.ready ? <span className="chip green"><Icon name="check" size={11} /> {t('lobby.readyChip')}</span> : <span className="chip">{t('lobby.waiting')}</span>}
              </div>
            ))}
            {players.length < 2 && (
              <div className="row" style={{ padding: '12px 14px', borderRadius: 10, border: '1px dashed var(--border-hi)', color: 'var(--text-3)', justifyContent: 'center', gap: 8 }}>
                <Icon name="plus" size={14} /> <span style={{ fontSize: 13 }}>{t('lobby.waitingForOpponent')}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div className="row" style={{ padding: '14px 14px 8px' }}>
          <div className="t-h3">{t('lobby.roomChat')}</div>
          <div className="spacer" />
          <span className={`chip ${status === 'connected' ? 'green' : 'amber'}`}>{status === 'connected' ? t('lobby.onlineChat') : t('lobby.connectingChat')}</span>
        </div>
        <div ref={chatRef} style={{ flex: 1, padding: 14, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {chatEvents.length === 0 && (
            <div className="t-cap" style={{ textAlign: 'center', color: 'var(--text-3)' }}>{isConnecting ? t('lobby.connecting') : t('lobby.noMessagesYet')}</div>
          )}
          {chatEvents.map((ev, i) => <ChatEvent key={i} ev={ev} />)}
        </div>
        <div style={{ borderTop: '1px solid var(--border)', padding: 10, display: 'flex', gap: 6 }}>
          <input
            className="input"
            placeholder={t('lobby.typeMessage')}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSendChat(); }}
            style={{ padding: '7px 10px', fontSize: 12 }}
            disabled={status !== 'connected'}
          />
          <button className="btn icon ghost" onClick={handleSendChat} disabled={status !== 'connected'}>
            <Icon name="send" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
