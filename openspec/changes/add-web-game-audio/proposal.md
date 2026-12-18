# Proposal

> Priority: **P2**. Source: web app review 2026-12-18. Order: 10 of 13 (web review set). Depends on: `improve-web-local-match-flow`.

## Why

Settings > Audio on web has a mute switch and three volume sliders that control nothing, because the web app has no sound. Its text says that sounds are synthesized in real time. Desktop already has this in `audio.service.ts`, and the `ui-design-system` spec requires procedural audio.

## What Changes

- Bring desktop's procedural sounds to web: move, capture, win, match found and ambient music.
- Connect the existing volume and mute settings.
- Start audio only after the user's first interaction, as browsers require.
- Pause music while the tab is hidden.

## Non-goals

- Recorded audio files.
- New sounds or changes to desktop's sounds.

## Acceptance Criteria

- A move and a capture each play a sound at the configured volume.
- Mute silences everything at once, and the saved levels return when unmuted.
- No browser autoplay warning appears on load.
- A browser without Web Audio still runs the game without errors.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: adds web audio feedback.

## Impact

- A new `apps/web/src/services/audio.service.ts` and `src/hooks/useAudioSync.ts`, ported from desktop
- The play page and the layout
