import type { Player, TimeControl, TimeControlKey, TimeControlWire } from '@ultimate-tricki/types';

/** What older clients and the server's integer columns use for "no limit". */
const UNLIMITED_SECONDS = 9999;

export const MAX_BASE_MINUTES = 60;
export const MAX_INCREMENT_SECONDS = 60;

export const UNLIMITED: TimeControl = { unlimited: true };

export function timed(baseSeconds: number, incrementSeconds = 0): TimeControl {
  return { unlimited: false, baseSeconds, incrementSeconds };
}

export const TIME_PRESETS = {
  none: UNLIMITED,
  blitz: timed(300, 3),
  rapid: timed(600, 5),
} as const satisfies Record<Exclude<TimeControlKey, 'custom'>, TimeControl>;

const clamp = (value: number, min: number, max: number): number =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : min;

/** A custom control from user input, clamped to what the server accepts. */
export function customTimeControl(minutes: number, incrementSeconds: number): TimeControl {
  return timed(clamp(minutes, 1, MAX_BASE_MINUTES) * 60, clamp(incrementSeconds, 0, MAX_INCREMENT_SECONDS));
}

/** "5+3", "7.5+0" or "∞". */
export function formatTimeControl(tc: TimeControl): string {
  return tc.unlimited ? '∞' : `${Math.round((tc.baseSeconds / 60) * 10) / 10}+${tc.incrementSeconds}`;
}

/** "mm:ss", or "∞" when the clock doesn't run. */
export function formatClock(seconds: number, tc: TimeControl): string {
  if (tc.unlimited) return '∞';
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Time class for the room list. A preset without its increment keeps the class. */
export function timeControlKey(tc: TimeControl): TimeControlKey {
  if (tc.unlimited) return 'none';
  for (const key of ['blitz', 'rapid'] as const) {
    const preset = TIME_PRESETS[key];
    if (!preset.unlimited && tc.baseSeconds === preset.baseSeconds
      && (tc.incrementSeconds === 0 || tc.incrementSeconds === preset.incrementSeconds)) return key;
  }
  return 'custom';
}

/** The exact time of a listed room, or null when its time class label already says it (or it isn't known). */
export function listedTimeLabel(baseSeconds: number | null, incrementSeconds: number | null): string | null {
  if (baseSeconds === null) return null;
  const label = formatTimeControl(timed(baseSeconds, incrementSeconds ?? 0));
  return Object.values(TIME_PRESETS).some((preset) => formatTimeControl(preset) === label) ? null : label;
}

/** Seconds a clock starts with. Unlimited clocks hold a value that is never shown nor counted down. */
export function startSeconds(tc: TimeControl): number {
  return tc.unlimited ? UNLIMITED_SECONDS : tc.baseSeconds;
}

export function withoutIncrement(tc: TimeControl): TimeControl {
  return tc.unlimited ? tc : timed(tc.baseSeconds);
}

export interface ClockTimes {
  timeX: number;
  timeO: number;
}

/** Clocks after `mover` made a valid move. */
export function applyIncrement(clock: ClockTimes, mover: Player, tc: TimeControl): ClockTimes {
  const gain = tc.unlimited ? 0 : tc.incrementSeconds;
  return {
    timeX: clock.timeX + (mover === 'X' ? gain : 0),
    timeO: clock.timeO + (mover === 'O' ? gain : 0),
  };
}

/** Time both players used together, from the remaining clocks. 0 when unlimited, which measures no time. */
export function usedSeconds(tc: TimeControl, clock: ClockTimes, moves: number): number {
  if (tc.unlimited) return 0;
  return Math.max(0, 2 * tc.baseSeconds + moves * tc.incrementSeconds - clock.timeX - clock.timeO);
}

export function timeControlToWire(tc: TimeControl): Required<TimeControlWire> {
  return {
    timeControlSeconds: startSeconds(tc),
    incrementSeconds: tc.unlimited ? 0 : tc.incrementSeconds,
    unlimited: tc.unlimited,
  };
}

export function timeControlFromWire(wire: TimeControlWire): TimeControl {
  if (wire.unlimited || wire.timeControlSeconds >= UNLIMITED_SECONDS) return UNLIMITED;
  return timed(wire.timeControlSeconds, wire.incrementSeconds ?? 0);
}
