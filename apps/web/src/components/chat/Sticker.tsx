'use client';

import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { STICKERS, type StickerId } from '@ultimate-tricki/ui/stickers';

/** A face of the chat. Leave `named` out when the control around it already has a name. */
export function Sticker({ id, size, named = false }: { id: StickerId; size: number; named?: boolean }): ReactElement {
  const { t } = useTranslation();
  return (
    <span
      {...(named ? { role: 'img', 'aria-label': t(`quickChat.stickers.${id}`) } : { 'aria-hidden': true })}
      style={{ width: size, height: size, display: 'inline-block' }}
      dangerouslySetInnerHTML={{ __html: STICKERS[id] }}
    />
  );
}
