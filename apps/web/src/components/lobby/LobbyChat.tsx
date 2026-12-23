'use client';

import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { ChatLine } from '@/components/chat/ChatLine';
import { QuickChat } from '@/components/chat/QuickChat';
import { useNetworkStore } from '@/stores/network.store';

interface LobbyChatProps {
  online: boolean;
  onSend: (code: ChatCode) => void;
}

export function LobbyChat({ online, onSend }: LobbyChatProps): React.ReactElement {
  const { t } = useTranslation();
  const chatItems = useNetworkStore((s) => s.chatItems);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [chatItems]);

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
        {chatItems.map((item, i) => <ChatLine key={i} item={item} />)}
      </div>
      <QuickChat disabled={!online} onSend={onSend} />
    </div>
  );
}
