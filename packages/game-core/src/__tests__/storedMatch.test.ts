import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitForStoredMatch } from '../storedMatch';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('waitForStoredMatch', () => {
  it('returns the match found on the first read without waiting', async () => {
    const read = vi.fn().mockResolvedValue({ id: 'm' });
    await expect(waitForStoredMatch(read)).resolves.toEqual({ id: 'm' });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('retries after a delay until the match appears', async () => {
    const read = vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('net')).mockResolvedValue({ id: 'm' });
    const result = waitForStoredMatch(read, { delayMs: 500 });
    await vi.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toEqual({ id: 'm' });
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('gives up with null after the limited attempts', async () => {
    const read = vi.fn().mockResolvedValue(null);
    const result = waitForStoredMatch(read, { attempts: 3, delayMs: 100 });
    await vi.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toBeNull();
    expect(read).toHaveBeenCalledTimes(3);
  });
});
