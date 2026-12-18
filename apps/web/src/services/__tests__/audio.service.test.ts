import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeParam {
  value = 1;
  cancelScheduledValues = vi.fn();
  linearRampToValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
  setValueAtTime = vi.fn((v: number) => { this.value = v; });
  setTargetAtTime = vi.fn((v: number) => { this.value = v; });
}

class FakeContext {
  static instances: FakeContext[] = [];
  state = 'running';
  currentTime = 0;
  destination = {};
  gains: { gain: FakeParam; connect: () => void }[] = [];
  oscillators: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  resume = vi.fn(async () => {});
  constructor() { FakeContext.instances.push(this); }
  createGain() {
    const node = { gain: new FakeParam(), connect: vi.fn() };
    this.gains.push(node);
    return node;
  }
  createOscillator() {
    const node = { type: '', frequency: new FakeParam(), detune: new FakeParam(), connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    this.oscillators.push(node);
    return node;
  }
}

let audio: typeof import('../audio.service');
const context = (): FakeContext => FakeContext.instances[0];

beforeEach(async () => {
  FakeContext.instances = [];
  vi.stubGlobal('AudioContext', FakeContext);
  vi.resetModules();
  audio = await import('../audio.service');
});
afterEach(() => vi.unstubAllGlobals());

describe('audio service', () => {
  it('creates nothing before the first interaction', () => {
    audio.setVolumeMaster(50);
    audio.startMusic();
    audio.playMove();
    expect(FakeContext.instances).toHaveLength(0);
  });

  it('applies the levels set earlier and starts the waiting music once unlocked', () => {
    audio.setVolumeMaster(50);
    audio.setVolumeSfx(20);
    audio.startMusic();
    audio.unlock();
    audio.unlock();
    expect(FakeContext.instances).toHaveLength(1);
    expect(context().gains.slice(0, 3).map((g) => g.gain.value)).toEqual([0.5, 0.2, 0.35]);
    expect(context().oscillators).toHaveLength(4);
  });

  it('plays each sound and stops the music', () => {
    audio.unlock();
    audio.playMove();
    expect(context().oscillators).toHaveLength(1);
    audio.playSubBoardCapture();
    expect(context().oscillators).toHaveLength(4);
    audio.startMusic();
    audio.stopMusic();
    expect(context().oscillators.slice(4).every((o) => o.stop.mock.calls.length === 1)).toBe(true);
  });

  it('silences at once when the level is 0', () => {
    audio.unlock();
    audio.setVolumeMaster(0);
    expect(context().gains[0].gain.setValueAtTime).toHaveBeenCalledWith(0, 0);
  });

  it('resumes a suspended context', () => {
    audio.unlock();
    context().state = 'suspended';
    audio.unlock();
    expect(context().resume).toHaveBeenCalledTimes(1);
  });

  it('does nothing without Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined);
    audio.startMusic();
    expect(() => { audio.unlock(); audio.setVolumeMaster(10); audio.playMove(); audio.playWin(); audio.stopMusic(); }).not.toThrow();
  });
});
