import { describe, expect, it } from 'vitest';
import {
  TIME_PRESETS, UNLIMITED, applyIncrement, customTimeControl, formatClock, formatTimeControl, listedTimeLabel,
  startSeconds, timeControlFromWire, timeControlKey, timeControlToWire, timed, usedSeconds, withoutIncrement,
} from '../timeControl';

describe('time controls', () => {
  it.each([
    ['none', '∞', 9999],
    ['blitz', '5+3', 300],
    ['rapid', '10+5', 600],
  ] as const)('preset %s is %s', (key, label, start) => {
    const tc = TIME_PRESETS[key];
    expect(formatTimeControl(tc)).toBe(label);
    expect(startSeconds(tc)).toBe(start);
    expect(timeControlKey(tc)).toBe(key);
    expect(timeControlFromWire(timeControlToWire(tc))).toEqual(tc);
  });

  it('clamps custom values to what the server accepts', () => {
    expect(customTimeControl(7, 4)).toEqual(timed(420, 4));
    expect(customTimeControl(0, -1)).toEqual(timed(60, 0));
    expect(customTimeControl(999, 999)).toEqual(timed(3600, 60));
    expect(customTimeControl(NaN, NaN)).toEqual(timed(60, 0));
    expect(timeControlKey(customTimeControl(7, 4))).toBe('custom');
  });

  it('keeps the time class of a preset without increment, but not of another increment', () => {
    expect(timeControlKey(timed(300))).toBe('blitz');
    expect(timeControlKey(timed(300, 10))).toBe('custom');
  });

  it('labels listed rooms with their exact time when the class does not say it', () => {
    expect(listedTimeLabel(420, 4)).toBe('7+4');
    expect(listedTimeLabel(300, 0)).toBe('5+0');
    expect(listedTimeLabel(300, 3)).toBeNull();
    expect(listedTimeLabel(null, null)).toBeNull();
  });

  it('adds the increment only to the mover', () => {
    const clock = { timeX: 290, timeO: 300 };
    expect(applyIncrement(clock, 'X', TIME_PRESETS.blitz)).toEqual({ timeX: 293, timeO: 300 });
    expect(applyIncrement(clock, 'O', TIME_PRESETS.blitz)).toEqual({ timeX: 290, timeO: 303 });
    expect(applyIncrement(clock, 'X', UNLIMITED)).toEqual(clock);
    expect(applyIncrement(clock, 'X', withoutIncrement(TIME_PRESETS.blitz))).toEqual(clock);
  });

  it('measures used time net of increments', () => {
    expect(usedSeconds(timed(300), { timeX: 240, timeO: 210 }, 42)).toBe(150);
    // X used 10 s and gained 3, O used 5 s and gained 3.
    expect(usedSeconds(TIME_PRESETS.blitz, { timeX: 293, timeO: 298 }, 2)).toBe(15);
    expect(usedSeconds(UNLIMITED, { timeX: 9999, timeO: 9999 }, 30)).toBe(0);
  });

  it('reads messages of older clients', () => {
    expect(timeControlFromWire({ timeControlSeconds: 300 })).toEqual(timed(300, 0));
    expect(timeControlFromWire({ timeControlSeconds: 9999 })).toEqual(UNLIMITED);
  });

  it('formats clocks', () => {
    expect(formatClock(293, TIME_PRESETS.blitz)).toBe('04:53');
    expect(formatClock(9999, UNLIMITED)).toBe('∞');
  });
});
