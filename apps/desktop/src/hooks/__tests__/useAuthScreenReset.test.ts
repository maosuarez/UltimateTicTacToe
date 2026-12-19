// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAuthScreenReset } from '../useAuthScreenReset';

const run = (initial: [boolean, boolean], next: [boolean, boolean]): number => {
  const goHome = vi.fn();
  const { rerender } = renderHook(({ a, g }) => useAuthScreenReset(a, g, goHome), { initialProps: { a: initial[0], g: initial[1] } });
  rerender({ a: next[0], g: next[1] });
  return goHome.mock.calls.length;
};

describe('useAuthScreenReset', () => {
  it('goes home on sign-out and when a guest becomes an account', () => {
    expect(run([true, false], [false, false])).toBe(1);
    expect(run([true, true], [false, false])).toBe(1);
    expect(run([true, true], [true, false])).toBe(1);
  });

  it('stays put on boot, guest entry and no change', () => {
    expect(run([false, false], [true, false])).toBe(0);
    expect(run([false, false], [true, true])).toBe(0);
    expect(run([true, true], [true, true])).toBe(0);
  });
});
