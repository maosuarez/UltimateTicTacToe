# Outcome & Alert SFX — Generation Prompts

End-of-match and matchmaking cues, routed through the **SFX** volume bus. Delivery spec matches `gameplay-sfx.md` (`.ogg` runtime + 48 kHz/24-bit `.wav` master, peak −6 dBFS, no leading silence), except these may be **stereo**.

## 1. `sfx-victory` — match won

Replaces `playWin()` (C5–E5–G5–C6 triangle arpeggio, ~1 s).

| Field | Target |
|---|---|
| Duration | 1.2–2.0 s |
| Mood | Triumphant but refined, earned rather than flashy |
| Harmony | C major, resolving upward to the octave |

> A short elegant victory fanfare: four ascending bell-synth notes (C, E, G, high C) over a warm pad swell, finished with a gentle sparkle tail. Modern and minimal — think premium strategy game, not arcade jackpot.

## 2. `sfx-defeat` — match lost

Not yet implemented procedurally (currently silent).

| Field | Target |
|---|---|
| Duration | 1.0–1.5 s |
| Mood | Reflective, soft, encouraging a rematch |
| Harmony | Descending minor third into A minor |

> A soft, reflective defeat sting: two or three descending mellow electric-piano notes resolving into A minor, with a short airy reverb. Gentle and dignified — disappointment without sadness. No trombones, no "wah-wah" comedy.

## 3. `sfx-match-found` — online match starts / opponent joined

Replaces `playMatchFound()` (G4–C5–E5–G5 triangle arpeggio, ~850 ms).

| Field | Target |
|---|---|
| Duration | 0.8–1.2 s |
| Mood | Alert, inviting, energizing |
| Harmony | G → C major, ascending |

> An attention-grabbing but pleasant match-found chime: four quick ascending crystalline synth plucks (G, C, E, G) with a subtle whoosh underneath. Clear enough to notice from another window, never startling.

## 4. `sfx-draw` — match drawn (optional)

| Field | Target |
|---|---|
| Duration | 0.8–1.2 s |
| Mood | Neutral, balanced |

> A balanced, neutral resolution chime: two soft bell tones a perfect fifth apart (C and G) played together, fading evenly. Calm and conclusive.
