import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { ChatLine } from '@/components/chat/ChatLine';
import { QuickChat } from '@/components/chat/QuickChat';
import { useNetworkStore } from '@/stores/network.store';
import { connectionChip } from '@/components/lobby/ConnectionChip';
import type { ConnectionStatus } from '@/types/network.types';

interface LobbyChatProps {
  status: ConnectionStatus;
  onSend: (code: ChatCode) => void;
}

/** The room's chat: system lines, messages and the faces and phrases to send. */
export function LobbyChat({ status, onSend }: LobbyChatProps): React.ReactElement {
  const { t } = useTranslation();
  const chatItems = useNetworkStore((s) => s.chatItems);
  const listRef = React.useRef<HTMLDivElement>(null);
  const isConnecting = status === 'connecting' || status === 'idle';
  const chip = connectionChip(status);

  React.useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [chatItems]);

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div className="row" style={{ padding: '14px 14px 8px' }}>
        <div className="t-h3">{t('lobby.roomChat')}</div>
        <div className="spacer"/>
        <span className={`chip ${chip.tone}`}>{t(chip.labelKey).toLowerCase()}</span>
      </div>
      <div ref={listRef} style={{ flex: 1, padding: 14, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {chatItems.length === 0 && (
          <div className="t-cap" style={{ textAlign: 'center', color: 'var(--text-3)' }}>
            {isConnecting ? t('lobby.connecting') : t('lobby.noMessagesYet')}
          </div>
        )}
        {chatItems.map((item, i) => <ChatLine key={i} item={item} />)}
      </div>
      <QuickChat disabled={status !== 'connected'} onSend={onSend} />
    </div>
  );
}
