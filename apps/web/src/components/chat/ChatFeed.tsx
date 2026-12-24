'use client';

import { useEffect, useRef, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { useNetworkStore } from '@/stores/network.store';
import type { ConnectionStatus } from '@/types/network.types';
import { ChatLine } from './ChatLine';
import { QuickChat } from './QuickChat';

interface ChatFeedProps {
  status: ConnectionStatus;
  onSend: (code: ChatCode) => void;
}

/** What was said in the room, and the faces and phrases to answer with. */
export function ChatFeed({ status, onSend }: ChatFeedProps): ReactElement {
  const { t } = useTranslation();
  const chatItems = useNetworkStore((s) => s.chatItems);
  const listRef = useRef<HTMLDivElement>(null);
  const isConnecting = status === 'connecting' || status === 'idle';

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [chatItems]);

  return (
    <>
      <div ref={listRef} style={{ flex: 1, minHeight: 0, padding: 14, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {chatItems.length === 0 && (
          <div className="t-cap" style={{ textAlign: 'center', color: 'var(--text-3)' }}>
            {isConnecting ? t('lobby.connecting') : t('lobby.noMessagesYet')}
          </div>
        )}
        {chatItems.map((item, i) => <ChatLine key={i} item={item} />)}
      </div>
      <QuickChat disabled={status !== 'connected'} onSend={onSend} />
    </>
  );
}
