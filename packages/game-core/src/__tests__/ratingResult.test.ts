import { describe, expect, it } from 'vitest';
import { formatRatingChange, isRatedMatch, ratingResultFor, type StoredRatingFields } from '../ratingResult';

const online: StoredRatingFields = { mode: 'online', playerXId: 'a', playerOId: 'b', ratingChangeX: 24, ratingChangeO: -24 };

describe('ratingResultFor', () => {
  it('reads the change of the side asked for', () => {
    expect(ratingResultFor(online, 'X', 1024)).toEqual({ status: 'rated', change: 24, newRating: 1024 });
    expect(ratingResultFor(online, 'O', 1176)).toEqual({ status: 'rated', change: -24, newRating: 1176 });
  });

  it('keeps a zero change as a rated result', () => {
    expect(ratingResultFor({ ...online, ratingChangeX: 0, ratingChangeO: 0 }, 'X', 1000)).toEqual({ status: 'rated', change: 0, newRating: 1000 });
  });

  it.each([
    ['hot-seat', { mode: 'local' }],
    ['AI', { mode: 'ai' }],
    ['guest opponent', { playerOId: null }],
    ['same account', { playerOId: 'a' }],
    ['casual match', { isRated: false }],
  ])('is unrated for %s', (_name, patch) => {
    expect(isRatedMatch({ ...online, ...patch })).toBe(false);
    expect(ratingResultFor({ ...online, ...patch }, 'X', 1000)).toEqual({ status: 'unrated' });
  });
});

describe('isRatedMatch', () => {
  it('treats a row without the stored value as rated', () => {
    expect(isRatedMatch(online)).toBe(true);
    expect(isRatedMatch({ ...online, isRated: true })).toBe(true);
  });
});

describe('formatRatingChange', () => {
  it('signs gains and losses and marks zero', () => {
    expect([formatRatingChange(24), formatRatingChange(-16), formatRatingChange(0)]).toEqual(['+24', '-16', '±0']);
  });
});
