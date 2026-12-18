'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar } from '@/components/ui';
import { useNetworkStore } from '@/stores/network.store';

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

interface LobbyChatProps {
  online: boolean;
  onSend: (text: string) => void;
}

export function LobbyChat({ online, onSend }: LobbyChatProps): React.ReactElement {
  const { t } = useTranslation();
  const chatItems = useNetworkStore((s) => s.chatItems);
  const [chatInput, setChatInput] = useState('');
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [chatItems]);

  const handleSendChat = (): void => {
    const text = chatInput.trim();
    if (!text || !online) return;
    onSend(text);
    setChatInput('');
  };

  const chatEvents: ChatEventData[] = chatItems.map((item) => ({
    kind: item.kind,
    txt: item.text,
    who: item.kind === 'msg' ? item.from : undefined,
    t: item.t,
  }));

  return (
    <div className="card lobby-chat" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div className="row" style={{ padding: '14px 14px 8px' }}>
        <div className="t-h3">{t('lobby.roomChat')}</div>
        <div className="spacer" />
        <span className={`chip ${online ? 'green' : 'amber'}`}>{online ? t('lobby.onlineChat') : t('lobby.connectingChat')}</span>
      </div>
      <div ref={chatRef} style={{ flex: 1, padding: 14, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {chatEvents.length === 0 && (
          <div className="t-cap" style={{ textAlign: 'center', color: 'var(--text-3)' }}>{online ? t('lobby.noMessagesYet') : t('lobby.connecting')}</div>
        )}
        {chatEvents.map((ev, i) => <ChatEvent key={i} ev={ev} />)}
      </div>
      <div style={{ borderTop: '1px solid var(--border)', padding: 10, display: 'flex', gap: 6 }}>
        <input
          className="input"
          placeholder={t('lobby.typeMessage')}
          aria-label={t('lobby.typeMessage')}
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSendChat(); }}
          style={{ padding: '7px 10px', fontSize: 12 }}
          disabled={!online}
        />
        <button className="btn icon ghost" aria-label={t('lobby.sendMessage')} onClick={handleSendChat} disabled={!online}>
          <Icon name="send" size={14} />
        </button>
      </div>
    </div>
  );
}
