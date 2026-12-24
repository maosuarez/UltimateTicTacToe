import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchTerminationResult } from '@ultimate-tricki/types';
import { ABANDON_GRACE_MS, CLAIM_RETRY_MS, PRESENCE_BEAT_MS, guardMatchPresence } from '../matchPresence';

const WON: MatchTerminationResult = { ok: true, winner: 'X', terminationReason: 'abandonment', matchId: 'm' };

function setup(claim: () => Promise<MatchTerminationResult> = () => Promise.resolve(WON)) {
  let leave = (): void => {};
  let comeBack = (): void => {};
  const deps = {
    touch: vi.fn(() => Promise.resolve()),
    claim: vi.fn(claim),
    isOver: vi.fn(() => false),
    onAway: vi.fn(),
    onClaimed: vi.fn(),
    stopWatching: vi.fn(),
  };
  const stop = guardMatchPresence({
    ...deps,
    watch: (onLeave, onReturn) => { leave = onLeave; comeBack = onReturn; return deps.stopWatching; },
  });
  return { ...deps, stop, leave: () => leave(), comeBack: () => comeBack() };
}

describe('guardMatchPresence', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('says at once and then regularly that the player is here, until the match is over', async () => {
    const t = setup();
    expect(t.touch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(PRESENCE_BEAT_MS * 2);
    expect(t.touch).toHaveBeenCalledTimes(3);
    t.isOver.mockReturnValue(true);
    await vi.advanceTimersByTimeAsync(PRESENCE_BEAT_MS * 2);
    expect(t.touch).toHaveBeenCalledTimes(3);
  });

  it('claims once the rival has been away for the whole grace period', async () => {
    const t = setup();
    t.leave();
    expect(t.onAway).toHaveBeenLastCalledWith(true);
    await vi.advanceTimersByTimeAsync(ABANDON_GRACE_MS - 1);
    expect(t.claim).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(t.onClaimed).toHaveBeenCalledWith(WON);
  });

  it('claims nothing when the rival comes back', async () => {
    const t = setup();
    t.leave();
    await vi.advanceTimersByTimeAsync(ABANDON_GRACE_MS - 1);
    t.comeBack();
    await vi.advanceTimersByTimeAsync(ABANDON_GRACE_MS * 2);
    expect(t.onAway).toHaveBeenLastCalledWith(false);
    expect(t.claim).not.toHaveBeenCalled();
  });

  it('asks again while the server still sees the rival', async () => {
    const t = setup(() => Promise.reject(new Error('OPPONENT_PRESENT')));
    t.leave();
    await vi.advanceTimersByTimeAsync(ABANDON_GRACE_MS + CLAIM_RETRY_MS * 2);
    expect(t.claim).toHaveBeenCalledTimes(3);
    t.comeBack();
    await vi.advanceTimersByTimeAsync(CLAIM_RETRY_MS * 3);
    expect(t.claim).toHaveBeenCalledTimes(3);
  });

  it('stops asking about a match that is already finished', async () => {
    const t = setup(() => Promise.reject(new Error('MATCH_FINISHED')));
    t.leave();
    await vi.advanceTimersByTimeAsync(ABANDON_GRACE_MS + CLAIM_RETRY_MS * 3);
    expect(t.claim).toHaveBeenCalledTimes(1);
  });

  it('leaves nothing running once stopped', async () => {
    const t = setup();
    t.leave();
    t.stop();
    await vi.advanceTimersByTimeAsync(ABANDON_GRACE_MS * 2);
    expect(t.stopWatching).toHaveBeenCalled();
    expect(t.claim).not.toHaveBeenCalled();
    expect(t.touch).toHaveBeenCalledTimes(1);
  });
});
