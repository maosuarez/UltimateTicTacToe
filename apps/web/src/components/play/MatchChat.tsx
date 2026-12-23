import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { ChatLine } from '@/components/chat/ChatLine';
import { QuickChat } from '@/components/chat/QuickChat';
import { useNetworkStore } from '@/stores/network.store';

export function MatchChat({ onSend }: { onSend: (code: ChatCode) => void }): React.ReactElement {
  const { t } = useTranslation();
  const chatItems = useNetworkStore((s) => s.chatItems);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [chatItems]);

  return (
    <>
      <div ref={chatRef} style={{ flex: 1, overflow: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
        {chatItems.length === 0 && (
          <div className="t-cap" style={{ textAlign: 'center' }}>{t('lobby.noMessagesYet')}</div>
        )}
        {chatItems.map((item, i) => <ChatLine key={i} item={item} />)}
      </div>
      <QuickChat onSend={onSend} />
    </>
  );
}
