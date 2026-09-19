import { describe, expect, it } from 'vitest';
import { reconcileClock, type ClockSync } from '../clockSync';

function sync(overrides: Partial<ClockSync> = {}): ClockSync {
  return {
    syncedAtClientMs: 0,
    timeRemainingX: 300,
    timeRemainingO: 280,
    turn: 'X',
    moveCount: 7,
    ...overrides,
  };
}

describe('reconcileClock', () => {
  it('freezes both banks at the synced values when no time has passed', () => {
    expect(reconcileClock(sync(), 0)).toEqual({ timeX: 300, timeO: 280 });
  });

  it('counts down only the active player (X) as client time advances', () => {
    expect(reconcileClock(sync({ turn: 'X' }), 5_000)).toEqual({ timeX: 295, timeO: 280 });
  });

  it('counts down only the active player (O) as client time advances', () => {
    expect(reconcileClock(sync({ turn: 'O' }), 12_000)).toEqual({ timeX: 300, timeO: 268 });
  });

  it('clamps the active player at 0 instead of going negative', () => {
    expect(reconcileClock(sync({ turn: 'O', timeRemainingO: 3 }), 10_000)).toEqual({ timeX: 300, timeO: 0 });
  });

  it('floors partial seconds instead of rounding', () => {
    // 2.9s elapsed should read as 2s still spent, not 3.
    expect(reconcileClock(sync({ turn: 'X' }), 2_900)).toEqual({ timeX: 298, timeO: 280 });
  });

  it('ignores a syncedAtClientMs from the future (clock moved backwards) rather than adding time back', () => {
    expect(reconcileClock(sync({ turn: 'X', syncedAtClientMs: 10_000 }), 0)).toEqual({ timeX: 300, timeO: 280 });
  });
});
