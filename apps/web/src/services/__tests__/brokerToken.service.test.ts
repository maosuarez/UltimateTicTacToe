import { describe, expect, it } from 'vitest';
import { createRateLimiter, isUsableSecret, parseTokenRequest, topicFor } from '../brokerToken.service';

describe('parseTokenRequest', () => {
  it('accepts a room code or a match id, not both or anything else', () => {
    expect(parseTokenRequest({ room: 'ABC-234' })).toEqual({ kind: 'room', code: 'ABC-234' });
    expect(parseTokenRequest({ matchId: '123E4567-E89B-42D3-A456-426614174000' })).toEqual({ kind: 'match', matchId: '123e4567-e89b-42d3-a456-426614174000' });
    expect(parseTokenRequest({ room: '+/#' })).toBeNull();
    expect(parseTokenRequest(null)).toBeNull();
    expect(parseTokenRequest('x')).toBeNull();
  });

  it('builds the topic the clients use', () => {
    expect(topicFor({ kind: 'room', code: 'ABC-234' })).toBe('ultimate-tricki/rooms/ABC-234');
  });
});

describe('createRateLimiter', () => {
  it('allows the limit per window and starts over after it', () => {
    const limiter = createRateLimiter(2, 1000);
    expect([limiter.hit('a', 0), limiter.hit('a', 1), limiter.hit('a', 2)]).toEqual([true, true, false]);
    expect(limiter.hit('b', 2)).toBe(true);
    expect(limiter.hit('a', 1000)).toBe(true);
  });
});

describe('isUsableSecret', () => {
  it('requires at least 32 characters', () => {
    expect(isUsableSecret(undefined)).toBe(false);
    expect(isUsableSecret('x'.repeat(31))).toBe(false);
    expect(isUsableSecret('x'.repeat(32))).toBe(true);
  });
});
