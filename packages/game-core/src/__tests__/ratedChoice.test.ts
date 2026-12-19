import { describe, expect, it } from 'vitest';
import { guestFromWire, lacksAccount, matchRating, ratedFromWire } from '../ratedChoice';

const acc = (userId: string) => ({ userId, guest: false });
const guest = (userId: string) => ({ userId, guest: true });
const none = { userId: null, guest: false };

describe('ratedFromWire', () => {
  it('reads a boolean and treats anything else as rated', () => {
    expect([ratedFromWire(true), ratedFromWire(false)]).toEqual([true, false]);
    expect([undefined, null, 'false', 0, {}].map(ratedFromWire)).toEqual([true, true, true, true, true]);
  });
});

describe('matchRating', () => {
  it('is rated only for a rated choice between two accounts', () => {
    expect(matchRating(true, acc('a'), acc('b'))).toBe('rated');
    expect(matchRating(false, acc('a'), acc('b'))).toBe('casual');
  });

  it('is casual when either player has no account, whatever the choice', () => {
    expect(matchRating(true, none, acc('b'))).toBe('casual');
    expect(matchRating(true, acc('a'), none)).toBe('casual');
    expect(lacksAccount(acc('a'), acc('b'))).toBe(false);
    expect(lacksAccount(none, acc('b'))).toBe(true);
  });

  it('is casual when either player is a guest, who has an id but no account', () => {
    expect(matchRating(true, guest('a'), acc('b'))).toBe('casual');
    expect(matchRating(true, acc('a'), guest('b'))).toBe('casual');
    expect(matchRating(true, guest('a'), guest('b'))).toBe('casual');
  });
});

describe('guestFromWire', () => {
  it('only a boolean true is a guest', () => {
    expect([true, false, undefined, null, 'true', 1].map(guestFromWire)).toEqual([true, false, false, false, false, false]);
  });
});
