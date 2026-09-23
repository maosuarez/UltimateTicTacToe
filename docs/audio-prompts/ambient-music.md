# Ambient Music Loop — Generation Prompt

Replaces the procedural pad in `startMusic()` (`apps/desktop/src/services/audio.service.ts`), which currently holds a static C3/G3/C4 drone of detuned sine oscillators. Routed through the **Music** volume bus.

## Asset: `music-ambient-loop`

| Field | Target |
|---|---|
| Role | Background bed for menus, lobby and active matches |
| Duration | 60 s, seamless loop (last bar resolves into the first) |
| Tempo | 70–80 BPM, no hard downbeats |
| Key | C major / A minor (matches current procedural drone) |
| Loudness | −23 LUFS integrated, true peak ≤ −3 dBTP (sits under SFX) |
| Dynamics | Flat — no builds, drops or silences longer than 1 s |

### Prompt

> Minimalist sci-fi ambient loop for a focused strategy board game. Warm analog synth pads, soft sub-bass drone on C, slow filter movement, faint glassy arpeggio far in the background, subtle tape saturation. Calm, precise, contemplative — like thinking three moves ahead. 75 BPM, no drums, no vocals, no melody that demands attention. Seamless 60-second loop.

### Negative directives

- No percussion, risers, impacts, or cinematic swells.
- No vocals, choirs, or spoken samples.
- No frequencies competing with the 300–1100 Hz band used by gameplay SFX (keep the arpeggio sparse and quiet there).

### Delivery

- `music-ambient-loop.ogg` (Vorbis q6) + `music-ambient-loop.wav` master (48 kHz / 24-bit, stereo).
- Loop points at sample 0 and end; verify with a crossfade-free loop playback.
- Not committed to git — upload to release storage and reference by URL (see proposal non-goals).
