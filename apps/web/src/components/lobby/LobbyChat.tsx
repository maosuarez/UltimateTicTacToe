'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar } from '@/components/ui';
import { useNetworkStore, type ChatItem } from '@/stores/network.store';
import { useFormat } from '@/hooks/useFormat';

function ChatEvent({ item }: { item: ChatItem }): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  if (item.kind === 'sys') {
    return (
      <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0', borderBottom: '1px dashed var(--border)' }}>
        {item.notice ? t(item.notice.key, { name: item.notice.name }) : item.text}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <Avatar name={item.from} size={24} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
          <b style={{ color: 'var(--text-2)' }}>{item.from}</b> · {format.time(item.at)}
        </div>
        <div style={{ fontSize: 13 }}>{item.text}</div>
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

  return (
    <div className="card lobby-chat" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div className="row" style={{ padding: '14px 14px 8px' }}>
        <div className="t-h3">{t('lobby.roomChat')}</div>
        <div className="spacer" />
        <span className={`chip ${online ? 'green' : 'amber'}`}>{online ? t('lobby.onlineChat') : t('lobby.connectingChat')}</span>
      </div>
      <div ref={chatRef} style={{ flex: 1, padding: 14, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {chatItems.length === 0 && (
          <div className="t-cap" style={{ textAlign: 'center', color: 'var(--text-3)' }}>{online ? t('lobby.noMessagesYet') : t('lobby.connecting')}</div>
        )}
        {chatItems.map((item, i) => <ChatEvent key={i} item={item} />)}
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
