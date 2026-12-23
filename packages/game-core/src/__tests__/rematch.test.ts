import { describe, expect, it, vi } from 'vitest';
import { canAskRematch, rematchPhase, startWhenFree } from '../rematch';

describe('rematchPhase', () => {
  it.each([
    [false, false, 'none', 'idle'],
    [true, false, 'none', 'waiting'],
    [true, true, 'none', 'silent'],
    [false, false, 'asked', 'invited'],
    [true, false, 'asked', 'starting'],
    // Both asked but no match came: the request may have been lost.
    [true, true, 'asked', 'silent'],
    [false, false, 'left', 'left'],
    [true, false, 'left', 'left'],
  ] as const)('asked %s, silent %s, rival %s: %s', (asked, silent, rival, phase) => {
    expect(rematchPhase({ asked, silent, rival })).toBe(phase);
  });

  it('can ask at first, when invited and after a silence', () => {
    expect((['idle', 'waiting', 'silent', 'invited', 'starting', 'left'] as const).filter(canAskRematch)).toEqual(['idle', 'silent', 'invited']);
  });
});

describe('startWhenFree', () => {
  const busy = { message: 'ALREADY_ACTIVE' };

  it('tries again while the previous match is closing', async () => {
    const start = vi.fn().mockRejectedValueOnce(busy).mockResolvedValueOnce(undefined);
    await startWhenFree(start, () => true, 0);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('gives up after four tries, on another error, or once a move was made', async () => {
    const always = vi.fn().mockRejectedValue(busy);
    await expect(startWhenFree(always, () => true, 0)).rejects.toBe(busy);
    expect(always).toHaveBeenCalledTimes(4);
    const other = vi.fn().mockRejectedValue({ message: 'offline' });
    await expect(startWhenFree(other, () => true, 0)).rejects.toEqual({ message: 'offline' });
    expect(other).toHaveBeenCalledTimes(1);
    const played = vi.fn().mockRejectedValue(busy);
    await expect(startWhenFree(played, () => false, 0)).rejects.toBe(busy);
    expect(played).toHaveBeenCalledTimes(1);
  });
});
