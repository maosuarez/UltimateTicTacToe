import { useEffect, useRef, useState } from 'react';
import { Avatar, Icon } from '@/components/ui';
import { useNetworkStore } from '@/stores/network.store';

export function MatchChat({ onSend }: { onSend: (text: string) => void }): React.ReactElement {
  const chatItems = useNetworkStore((s) => s.chatItems);
  const [chatInput, setChatInput] = useState('');
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [chatItems]);

  const handleSendChat = (): void => {
    const text = chatInput.trim();
    if (!text) return;
    onSend(text);
    setChatInput('');
  };

  return (
    <>
      <div ref={chatRef} style={{ flex: 1, overflow: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
        {chatItems.length === 0 && (
          <div className="t-cap" style={{ textAlign: 'center' }}>No messages yet</div>
        )}
        {chatItems.map((ev, i) => (
          ev.kind === 'sys' ? (
            <div key={i} className="t-cap" style={{ textAlign: 'center', padding: '4px 0', borderBottom: '1px dashed var(--border)' }}>{ev.text}</div>
          ) : (
            <div key={i} style={{ display: 'flex', gap: 8 }}>
              <Avatar name={ev.from} size={24} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: 'var(--text-3)' }}><b style={{ color: 'var(--text-2)' }}>{ev.from}</b> · {ev.t}</div>
                <div style={{ fontSize: 13 }}>{ev.text}</div>
              </div>
            </div>
          )
        ))}
      </div>
      <div style={{ borderTop: '1px solid var(--border)', padding: 10, display: 'flex', gap: 6 }}>
        <input
          className="input"
          placeholder="Type a message..."
          aria-label="Type a message"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSendChat(); }}
          style={{ padding: '7px 10px', fontSize: 12 }}
        />
        <button className="btn icon ghost" aria-label="Send message" onClick={handleSendChat}><Icon name="send" size={14} /></button>
      </div>
    </>
  );
}
