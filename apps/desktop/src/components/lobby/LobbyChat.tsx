import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar } from '@/components/ui';
import { useNetworkStore, type ChatItem } from '@/stores/network.store';
import { useFormat } from '@/hooks/useFormat';
import { connectionChip } from '@/components/lobby/ConnectionChip';
import type { ConnectionStatus } from '@/types/network.types';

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
  status: ConnectionStatus;
  onSend?: (text: string) => void;
}

/** The room's chat: system lines, messages and the box to write one. */
export function LobbyChat({ status, onSend }: LobbyChatProps): React.ReactElement {
  const { t } = useTranslation();
  const chatItems = useNetworkStore((s) => s.chatItems);
  const [input, setInput] = React.useState('');
  const listRef = React.useRef<HTMLDivElement>(null);
  const isConnecting = status === 'connecting' || status === 'idle';
  const chip = connectionChip(status);

  React.useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [chatItems]);

  const send = (): void => {
    const text = input.trim();
    if (!text) return;
    onSend?.(text);
    setInput('');
  };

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
        {chatItems.map((item, i) => <ChatEvent key={i} item={item} />)}
      </div>
      <div style={{ borderTop: '1px solid var(--border)', padding: 10, display: 'flex', gap: 6 }}>
        <input
          className="input"
          placeholder={t('lobby.typeMessage')}
          aria-label={t('a11y.chatMessage')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
          style={{ padding: '7px 10px', fontSize: 12 }}
          disabled={status !== 'connected'}
        />
        <button className="btn icon ghost" aria-label={t('a11y.sendMessage')} onClick={send} disabled={status !== 'connected'}>
          <Icon name="send" size={14}/>
        </button>
      </div>
    </div>
  );
}
