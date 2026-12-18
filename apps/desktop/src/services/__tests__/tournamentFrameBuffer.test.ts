import { describe, expect, it } from 'vitest';
import type { TournamentMoveEvent } from '@ultimate-tricki/types';
import { gameEngineService } from '@/services/game-engine.service';
import { createFrameBuffer } from '@/services/tournamentFrameBuffer';

const frame = (matchId: string, moveNumber: number): TournamentMoveEvent => ({
  tournamentId: 't', matchId, gameIndex: 0, moveNumber, player: 'X', move: { sb: 0, cell: 0 }, board: gameEngineService.initGame(),
});

describe('frame buffer (latest state wins)', () => {
  it('returns null for an unknown match', () => {
    expect(createFrameBuffer().latest('nope')).toBeNull();
  });

  it('keeps only the newest frame: a burst of pushes leaves just the last one', () => {
    const buf = createFrameBuffer();
    const frames = Array.from({ length: 50 }, (_, i) => frame('m1', i + 1));
    frames.forEach((f) => buf.push(f));
    expect(buf.latest('m1')).toBe(frames[49]);
  });

  it('reading does not consume the frame', () => {
    const buf = createFrameBuffer();
    const f = frame('m1', 1);
    buf.push(f);
    expect(buf.latest('m1')).toBe(f);
    expect(buf.latest('m1')).toBe(f);
  });

  it('keeps matches independent (interleaved events)', () => {
    const buf = createFrameBuffer();
    buf.push(frame('a', 1));
    buf.push(frame('b', 5));
    buf.push(frame('a', 2));
    expect(buf.latest('a')?.moveNumber).toBe(2);
    expect(buf.latest('b')?.moveNumber).toBe(5);
  });

  it('accepts skipped move numbers: the engine coalesces boards', () => {
    const buf = createFrameBuffer();
    buf.push(frame('m1', 2));
    buf.push(frame('m1', 17));
    expect(buf.latest('m1')?.moveNumber).toBe(17);
  });

  it('ignores a stale (lower move number) frame', () => {
    const buf = createFrameBuffer();
    buf.push(frame('a', 4));
    buf.push(frame('a', 3));
    expect(buf.latest('a')?.moveNumber).toBe(4);
  });

  it('drop forgets one match, clear forgets all', () => {
    const buf = createFrameBuffer();
    buf.push(frame('a', 1));
    buf.push(frame('b', 1));
    buf.drop('a');
    expect(buf.latest('a')).toBeNull();
    expect(buf.latest('b')).not.toBeNull();
    buf.clear();
    expect(buf.latest('b')).toBeNull();
  });
});
