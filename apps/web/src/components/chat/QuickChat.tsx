'use client';

import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { CHAT_PHRASES, CHAT_STICKERS, type ChatCode } from '@ultimate-tricki/game-core';
import { useNetworkStore } from '@/stores/network.store';
import { Sticker } from './Sticker';

interface QuickChatProps {
  disabled?: boolean;
  onSend: (code: ChatCode) => void;
}

/** The only way to write in the chat: a fixed list of faces and phrases, so nobody can send an insult. */
export function QuickChat({ disabled = false, onSend }: QuickChatProps): ReactElement {
  const { t } = useTranslation();
  const cooling = useNetworkStore((s) => s.chatCooling);
  const muted = useNetworkStore((s) => s.chatMuted);
  const setMuted = useNetworkStore((s) => s.setChatMuted);
  const off = disabled || cooling;
  return (
    <div role="group" aria-label={t('quickChat.title')} style={{ borderTop: '1px solid var(--border)', padding: 10, display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 2 }}>
        {CHAT_STICKERS.map((id) => (
          <button key={id} className="btn ghost" style={{ padding: 0, height: 44 }} aria-label={t(`quickChat.stickers.${id}`)} title={t(`quickChat.stickers.${id}`)} disabled={off} onClick={() => onSend(id)}>
            <Sticker id={id} size={34} />
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {CHAT_PHRASES.map((id) => (
          <button key={id} className="btn sm" style={{ flex: '1 1 auto' }} disabled={off} onClick={() => onSend(id)}>{t(`quickChat.phrases.${id}`)}</button>
        ))}
      </div>
      <button className="btn ghost sm" aria-pressed={muted} onClick={() => setMuted(!muted)}>{t(muted ? 'quickChat.unmute' : 'quickChat.mute')}</button>
    </div>
  );
}
