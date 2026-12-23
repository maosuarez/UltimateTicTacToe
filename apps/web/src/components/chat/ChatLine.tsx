'use client';

import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { isChatSticker } from '@ultimate-tricki/game-core';
import { AccountAvatar } from '@/components/ui';
import { useNetworkStore, type ChatItem } from '@/stores/network.store';
import { useFormat } from '@/hooks/useFormat';
import { Sticker } from './Sticker';

/** One line of the chat, in the reader's language whoever sent it. */
export function ChatLine({ item }: { item: ChatItem }): ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const authorId = useNetworkStore((s) => (item.kind === 'sys' ? null : item.mine ? s.myUserId : s.opponentUserId));
  if (item.kind === 'sys') {
    return (
      <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0', borderBottom: '1px dashed var(--border)' }}>
        {t(item.notice.key, { name: item.notice.name })}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <AccountAvatar name={item.from} userId={authorId} size={24} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
          <b style={{ color: 'var(--text-2)' }}>{item.from}</b> · {format.time(item.at)}
        </div>
        {isChatSticker(item.code)
          ? <Sticker id={item.code} size={44} named />
          : <div style={{ fontSize: 13 }}>{t(`quickChat.phrases.${item.code}`)}</div>}
      </div>
    </div>
  );
}
