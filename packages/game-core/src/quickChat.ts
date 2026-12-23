// Online chat without free text: players choose from a fixed list and only the code
// travels. Each client shows its own text for the code, so nobody can send an insult
// even with a modified app.

export const CHAT_PHRASES = ['luck', 'niceMove', 'thanks', 'unexpected', 'greatGame', 'thinking'] as const;
export const CHAT_STICKERS = [
  'happy', 'laugh', 'wink', 'cool', 'party', 'grateful',
  'surprised', 'unsure', 'nervous', 'sad', 'crying', 'sleepy',
] as const;

export type ChatPhrase = (typeof CHAT_PHRASES)[number];
export type ChatSticker = (typeof CHAT_STICKERS)[number];
export type ChatCode = ChatPhrase | ChatSticker;

/** Wait between two messages of the same player, so nobody floods the other. */
export const CHAT_COOLDOWN_MS = 3000;
/** The least time between two messages shown from the rival. Shorter than the wait above, because delivery times vary. */
export const CHAT_MIN_GAP_MS = 1500;

export function isChatSticker(value: unknown): value is ChatSticker {
  return (CHAT_STICKERS as readonly unknown[]).includes(value);
}

export function isChatCode(value: unknown): value is ChatCode {
  return isChatSticker(value) || (CHAT_PHRASES as readonly unknown[]).includes(value);
}

interface Incoming {
  /** As received: it can be anything. */
  code: unknown;
  muted: boolean;
  /** When the last message shown from the rival arrived. */
  lastAt: number | null;
  now: number;
}

/** The message to show, or null when it is not on the list, the rival is muted or it comes too soon. */
export function acceptChat({ code, muted, lastAt, now }: Incoming): ChatCode | null {
  if (muted || !isChatCode(code)) return null;
  return lastAt !== null && now - lastAt < CHAT_MIN_GAP_MS ? null : code;
}
