'use client';

import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { isChatSticker, type ChatCode } from '@ultimate-tricki/game-core';
import { Sticker } from '@/components/chat/Sticker';

/** What a player has just sent, in their card. */
export function ChatBubble({ code }: { code: ChatCode }): ReactElement {
  const { t } = useTranslation();
  return isChatSticker(code)
    ? <div className="chat-bubble sticker" role="status"><Sticker id={code} size={64} named /></div>
    : <div className="chat-bubble" role="status">{t(`quickChat.phrases.${code}`)}</div>;
}
