// useMatchReplay.ts — loads one recorded tournament match from local SQLite
// (via the service) and steps through it: first/prev/next/last, scrubbing and
// autoplay at a chosen speed. Per-mount state; the boards are built once by the
// pure `buildReplayFrames`, so stepping never recomputes the rules.

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TournamentMatchReplay } from '@ultimate-tricki/types';
import { tournamentService } from '@/services/native/tournament.service';
import { buildReplayFrames } from '@/utils/replayFrames';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import type { ReplayFrame } from '@/utils/replayFrames';

export interface ReplaySpeed {
  label: string;
  /** Milliseconds between moves while autoplaying. */
  ms: number;
}

export const REPLAY_SPEEDS: readonly ReplaySpeed[] = [
  { label: '0.5x', ms: 1200 },
  { label: '1x', ms: 600 },
  { label: '2x', ms: 300 },
  { label: '5x', ms: 120 },
  { label: '10x', ms: 60 },
];

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; error: ErrorKey }
  | { kind: 'ready'; replay: TournamentMatchReplay; frames: ReplayFrame[] };

/** Replays live on this device; a missing one has its own message, anything else a generic key. */
function loadErrorKey(err: unknown): ErrorKey {
  console.error('[useMatchReplay] load failed:', err);
  return errorKeyOf(err);
}

export function useMatchReplay(matchId: string): {
  load: LoadState;
  frame: ReplayFrame | null;
  index: number;
  lastIndex: number;
  playing: boolean;
  speedMs: number;
  goTo: (index: number) => void;
  first: () => void;
  prev: () => void;
  next: () => void;
  last: () => void;
  togglePlay: () => void;
  setSpeed: (ms: number) => void;
  retry: () => void;
} {
  const [load, setLoad] = useState<LoadState>({ kind: 'loading' });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(REPLAY_SPEEDS[1].ms);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoad({ kind: 'loading' });
    setIndex(0);
    setPlaying(false);
    tournamentService
      .getMatchReplay(matchId)
      .then((replay) => {
        if (!cancelled) setLoad({ kind: 'ready', replay, frames: buildReplayFrames(replay.moves) });
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoad({ kind: 'error', error: loadErrorKey(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [matchId, attempt]);

  const frames = load.kind === 'ready' ? load.frames : null;
  const lastIndex = frames === null ? 0 : frames.length - 1;

  const goTo = useCallback(
    (i: number) => {
      setPlaying(false);
      setIndex(Math.max(0, Math.min(i, lastIndex)));
    },
    [lastIndex],
  );

  // Autoplay: one step per tick; stops by itself on the last frame.
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setIndex((i) => {
        if (i >= lastIndex) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, speedMs);
    return () => clearInterval(timer);
  }, [playing, speedMs, lastIndex]);

  const togglePlay = useCallback(() => {
    // Pressing play on the last frame restarts from the beginning.
    if (!playing && index >= lastIndex) setIndex(0);
    setPlaying((p) => !p);
  }, [playing, index, lastIndex]);

  return useMemo(
    () => ({
      load,
      frame: frames === null ? null : (frames[index] ?? null),
      index,
      lastIndex,
      playing,
      speedMs,
      goTo,
      first: () => goTo(0),
      prev: () => goTo(index - 1),
      next: () => goTo(index + 1),
      last: () => goTo(lastIndex),
      togglePlay,
      setSpeed: setSpeedMs,
      retry: () => setAttempt((n) => n + 1),
    }),
    [load, frames, index, lastIndex, playing, speedMs, goTo, togglePlay],
  );
}
