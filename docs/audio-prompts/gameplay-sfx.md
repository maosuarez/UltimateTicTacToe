# Gameplay SFX — Generation Prompts

In-match sounds routed through the **SFX** volume bus. Current procedural sources live in `apps/desktop/src/services/audio.service.ts`.

## Shared delivery spec

- Format: `.ogg` (Vorbis q6) for runtime + `.wav` master (48 kHz / 24-bit).
- Mono unless noted; peak-normalized to −6 dBFS, no leading silence (> 5 ms trimmed).
- Tonal center: C major, to stay consistent with the capture/win chimes and ambient loop.
- Aesthetic: clean, tactile, minimal UI — "precision instrument", not arcade.

## 1. `sfx-move` — piece placed

Replaces `playMove()` (440 → 320 Hz sine blip, 120 ms).

| Field | Target |
|---|---|
| Duration | 80–120 ms |
| Mood | Crisp, satisfying, neutral |
| Frequency focus | 300–500 Hz body, soft 2–4 kHz transient |

> A clean tactile snap of a smooth stone piece being placed on a wooden board, with a subtle soft synthetic click layered on top. Short, dry, confident. No reverb tail.

Variations: deliver 3 subtle variants (`sfx-move-1..3`) to avoid repetition fatigue.

## 2. `sfx-subboard-capture` — sub-board won

Replaces `playSubBoardCapture()` (C5–E5–G5 triangle arpeggio, ~660 ms).

| Field | Target |
|---|---|
| Duration | 500–800 ms |
| Mood | Rewarding, harmonious, understated |
| Harmony | C major triad, ascending |

> A short harmonious chime: three quick ascending glassy bell tones (C, E, G) with a soft shimmer tail. Feels like locking a piece of a puzzle into place. Bright but not loud.

## 3. `sfx-invalid-move` — illegal cell / wrong sub-board

Not yet implemented procedurally.

| Field | Target |
|---|---|
| Duration | 100–180 ms |
| Mood | Gentle refusal, never punishing |
| Frequency focus | 120–250 Hz |

> A soft, low, muted thud — like tapping a felt-covered surface. Short and dull, clearly "not allowed" but friendly. No buzzers, no beeps, no harsh transients.

## 4. `sfx-countdown-tick` — timed-match clock (last 10 s)

Not yet implemented procedurally.

| Field | Target |
|---|---|
| Duration | 40–70 ms per tick; deliver a separate final-tick variant (150 ms) |
| Mood | Focused tension, subtle |

> A dry, precise wooden metronome tick, slightly muffled. Final variant: same tick with a faint higher-pitched ring to mark zero.
