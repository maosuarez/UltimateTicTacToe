import { describe, expect, it } from 'vitest';
import { MoveInbox, SeenIds } from '../messageDedupe';

describe('SeenIds', () => {
  it('accepts a message once and always accepts one without an id', () => {
    const seen = new SeenIds();
    expect(seen.isNew('a')).toBe(true);
    expect(seen.isNew('a')).toBe(false);
    expect(seen.isNew(undefined)).toBe(true);
    expect(seen.isNew(undefined)).toBe(true);
  });

  it('forgets the oldest ids past its limit', () => {
    const seen = new SeenIds(2);
    seen.isNew('a'); seen.isNew('b'); seen.isNew('c');
    expect(seen.isNew('a')).toBe(true);
    expect(seen.isNew('c')).toBe(false);
  });
});

describe('MoveInbox', () => {
  const m = (n: number | undefined) => ({ sb: 0, cell: n ?? 0, n });

  it('applies the next move and drops a repeat', () => {
    const inbox = new MoveInbox();
    expect(inbox.accept(0, m(1))).toEqual([m(1)]);
    expect(inbox.accept(1, m(1))).toEqual([]);
  });

  it('holds an early move until the missing one arrives', () => {
    const inbox = new MoveInbox();
    expect(inbox.accept(0, m(2))).toEqual([]);
    expect(inbox.accept(0, m(1))).toEqual([m(1), m(2)]);
    expect(inbox.accept(2, m(2))).toEqual([]);
  });

  it('passes moves from older clients through', () => {
    expect(new MoveInbox().accept(5, m(undefined))).toEqual([m(undefined)]);
  });

  it('forgets held moves on reset', () => {
    const inbox = new MoveInbox();
    inbox.accept(0, m(3));
    inbox.reset();
    expect(inbox.accept(0, m(1))).toEqual([m(1)]);
  });
});
