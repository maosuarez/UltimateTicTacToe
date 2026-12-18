// Procedural sounds (no audio files), ported from apps/desktop. Browsers only
// allow audio after the user interacts with the page: until unlock() creates
// the audio context, or where Web Audio is missing, every function does nothing.

interface Output {
  ctx: AudioContext;
  master: GainNode;
  sfx: GainNode;
  music: GainNode;
}

interface Note {
  freq: number;
  /** Seconds from now. */
  at: number;
  peak: number;
  attack: number;
  length: number;
}

const levels = { master: 70, sfx: 80, music: 35 };
let output: Output | null = null;
let unavailable = false;
let musicWanted = false;
let musicOscillators: OscillatorNode[] = [];

/** Call it from a user interaction. Safe to repeat: it also resumes a context the browser suspended. */
export function unlock(): void {
  if (unavailable) return;
  if (!output) {
    try {
      const ctx = new AudioContext();
      const [master, sfx, music] = [ctx.createGain(), ctx.createGain(), ctx.createGain()];
      master.connect(ctx.destination);
      sfx.connect(master);
      music.connect(master);
      master.gain.value = levels.master / 100;
      sfx.gain.value = levels.sfx / 100;
      music.gain.value = levels.music / 100;
      output = { ctx, master, sfx, music };
    } catch {
      unavailable = true;
      return;
    }
    if (musicWanted) playMusic(output);
  }
  if (output.ctx.state !== 'running') void output.ctx.resume().catch(() => {});
}

function setLevel(channel: keyof typeof levels, percent: number): void {
  levels[channel] = percent;
  if (!output) return;
  const { gain } = output[channel];
  const now = output.ctx.currentTime;
  gain.cancelScheduledValues(now);
  // Silence is immediate; any other level glides, which avoids clicks while dragging.
  if (percent === 0) gain.setValueAtTime(0, now);
  else gain.setTargetAtTime(percent / 100, now, 0.05);
}

export const setVolumeMaster = (percent: number): void => setLevel('master', percent);
export const setVolumeSfx = (percent: number): void => setLevel('sfx', percent);
export const setVolumeMusic = (percent: number): void => setLevel('music', percent);

function chime(notes: Note[]): void {
  if (!output) return;
  const { ctx, sfx } = output;
  for (const { freq, at, peak, attack, length } of notes) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + at;
    osc.connect(g);
    g.connect(sfx);
    osc.type = 'triangle';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.start(t);
    osc.stop(t + length);
  }
}

/** Short click for placing a piece. */
export function playMove(): void {
  if (!output) return;
  const { ctx, sfx } = output;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.connect(g);
  g.connect(sfx);
  osc.type = 'sine';
  osc.frequency.setValueAtTime(440, t);
  osc.frequency.exponentialRampToValueAtTime(320, t + 0.08);
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.start(t);
  osc.stop(t + 0.12);
}

/** Chime for capturing a sub-board. */
export function playSubBoardCapture(): void {
  chime([523.25, 659.25, 783.99].map((freq, i) => ({ freq, at: i * 0.08, peak: 0.25, attack: 0.02, length: 0.5 })));
}

/** Fanfare for the end of a match. */
export function playWin(): void {
  chime([523.25, 659.25, 783.99, 1046.5].map((freq, i) => ({ freq, at: i * 0.14, peak: 0.3, attack: 0.03, length: 0.6 })));
}

/** Ascending alert for the start of an online match. */
export function playMatchFound(): void {
  chime([392, 523.25, 659.25, 783.99].map((freq, i) => ({ freq, at: i * 0.1, peak: 0.35, attack: 0.03, length: 0.55 })));
}

/** Slow pad: two layers of slightly detuned oscillators. */
function playMusic({ ctx, music }: Output): void {
  musicOscillators = [[130.81, 0], [130.81, 7], [196, -5], [261.63, 3]].map(([freq, detune]) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.detune.value = detune;
    g.gain.value = 0.08;
    osc.connect(g);
    g.connect(music);
    osc.start();
    return osc;
  });
}

/** Before the audio is unlocked, the music waits for it. */
export function startMusic(): void {
  if (musicWanted) return;
  musicWanted = true;
  if (output) playMusic(output);
}

export function stopMusic(): void {
  musicWanted = false;
  for (const osc of musicOscillators) osc.stop();
  musicOscillators = [];
}
