import { describe, expect, it } from 'vitest';
import { countOpening, drawHostSide, drawSide, MAX_OPENING_LEAD } from '../openingBalance';

/** A repeatable source of chance (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('drawSide', () => {
  it('is even for a player who has opened as often as not', () => {
    expect(drawSide(0, () => 0.49)).toBe('X');
    expect(drawSide(0, () => 0.5)).toBe('O');
  });

  it('is decided once the lead is at its limit, or beyond', () => {
    for (const lead of [MAX_OPENING_LEAD, 50]) {
      expect(drawSide(lead, () => 0)).toBe('O');
      expect(drawSide(-lead, () => 0.999)).toBe('X');
    }
  });

  it('keeps the totals even at every moment, without a fixed pattern', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const random = seeded(seed);
      let balance = 0;
      const runs = new Set<number>();
      let run = 0;
      let last = '';
      for (let i = 0; i < 500; i++) {
        const side = drawSide(balance, random);
        balance = countOpening(balance, side);
        expect(Math.abs(balance)).toBeLessThanOrEqual(MAX_OPENING_LEAD);
        if (side === last) run += 1;
        else { if (run > 0) runs.add(run); run = 1; last = side; }
      }
      expect([...runs]).toEqual(expect.arrayContaining([1, 2, 3]));
    }
  });
});

describe('drawHostSide', () => {
  it('keeps X for the host when the joiner says nothing usable', () => {
    for (const joiner of [undefined, null, 'x', NaN, Infinity]) expect(drawHostSide(3, joiner, () => 0.999)).toBe('X');
  });

  it('looks at both players', () => {
    expect(drawHostSide(3, -3, () => 0)).toBe('O');
    expect(drawHostSide(-3, 3, () => 0.999)).toBe('X');
    expect(drawHostSide(2, 2, () => 0.49)).toBe('X');
    expect(drawHostSide(2, 2, () => 0.5)).toBe('O');
  });

  it('does not let a made-up balance count for more than the limit', () => {
    expect(drawHostSide(0, 1e9, () => 0.74)).toBe('X');
    expect(drawHostSide(0, 1e9, () => 0.76)).toBe('O');
  });
});
