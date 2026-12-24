## Why
The mobile Account screen was centred text with no header, laid out unlike every other screen. It kept its own cloud-only match list, written as long sentences, so it could disagree with History, and it showed the email instead of the player's name.

## What Changes
- Account has the common header with the back control, the player card of Profile, the five latest matches and Sign out.
- History and Account read one match list (cloud and phone, each match once) and draw it with the same row.
- The content comes in from top to bottom, and loading content keeps its place. With reduced motion nothing moves.

## Out of scope
- Account deletion stays in Settings.

## Superseded
The Account screen became part of Profile in `2026-12-23-mobile-single-profile`, so its requirement was not added to the main specs.
