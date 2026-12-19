import { describe, expect, it } from 'vitest';
import { localPlayerSide, opponentPresence } from '../matchStatus';

describe('opponentPresence', () => {
  it('claims a state only when the connection really tells it', () => {
    expect(opponentPresence('connected')).toBe('online');
    expect(opponentPresence('opponent_away')).toBe('offline');
  });

  it.each(['connecting', 'reconnecting', 'lost', null] as const)('says nothing while the link is %s', (link) => {
    expect(opponentPresence(link)).toBeUndefined();
  });
});

describe('localPlayerSide', () => {
  it('online it is the side the room assigned', () => {
    expect(localPlayerSide('online', 'O', null)).toBe('O');
    expect(localPlayerSide('online', 'X', null)).toBe('X');
  });

  it('against a bot it is the side the bot does not play', () => {
    expect(localPlayerSide('ai', null, 'O')).toBe('X');
    expect(localPlayerSide('ai', null, 'X')).toBe('O');
    expect(localPlayerSide('custom_agent', null, 'X')).toBe('O');
  });

  it('on a shared device it stays X', () => {
    expect(localPlayerSide('local', null, null)).toBe('X');
  });
});
