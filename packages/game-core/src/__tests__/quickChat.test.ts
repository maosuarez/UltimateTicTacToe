import { describe, expect, it } from 'vitest';
import { CHAT_MIN_GAP_MS, CHAT_PHRASES, CHAT_STICKERS, acceptChat, isChatCode } from '../quickChat';

const base = { code: 'niceMove' as unknown, muted: false, lastAt: null, now: 10_000 };

describe('quick chat', () => {
  it('knows every phrase and sticker, each under its own code', () => {
    const all = [...CHAT_PHRASES, ...CHAT_STICKERS];
    expect(all.every(isChatCode)).toBe(true);
    expect(new Set(all).size).toBe(all.length);
  });

  it('drops anything that is not on the list', () => {
    for (const code of ['you are bad', '', 'toString', undefined, null, 3, {}, ['niceMove']]) {
      expect(acceptChat({ ...base, code })).toBeNull();
    }
    expect(acceptChat(base)).toBe('niceMove');
  });

  it('drops messages from a muted rival', () => {
    expect(acceptChat({ ...base, muted: true })).toBeNull();
  });

  it('drops a message that comes right after another', () => {
    expect(acceptChat({ ...base, lastAt: base.now - CHAT_MIN_GAP_MS + 1 })).toBeNull();
    expect(acceptChat({ ...base, lastAt: base.now - CHAT_MIN_GAP_MS })).toBe('niceMove');
  });
});
