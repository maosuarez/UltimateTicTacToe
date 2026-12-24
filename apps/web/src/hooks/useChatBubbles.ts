'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { useNetworkStore, type ChatItem } from '@/stores/network.store';

const SHOWN_MS = 3000;

/** The message each player has just sent, while it is on screen. The ones from the lobby are not repeated. */
export function useChatBubbles(): { mine: ChatCode | null; rival: ChatCode | null } {
  return { mine: useBubble(true), rival: useBubble(false) };
}

function lastOf(items: ChatItem[], mine: boolean): ChatItem | undefined {
  return items.filter((c) => c.kind === 'msg' && c.mine === mine).at(-1);
}

function useBubble(mine: boolean): ChatCode | null {
  const last = useNetworkStore((s) => lastOf(s.chatItems, mine));
  const before = useRef(last);
  const [code, setCode] = useState<ChatCode | null>(null);
  useEffect(() => {
    if (last === before.current || last?.kind !== 'msg') return;
    setCode(last.code);
    const timer = setTimeout(() => setCode(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [last]);
  return code;
}
