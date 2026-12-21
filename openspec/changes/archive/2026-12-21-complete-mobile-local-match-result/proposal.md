# Proposal

> Priority: **P1**. Source: design review of the three apps 2026-12-18. Order: 17 of 20 (design review set). Depends on: `confirm-mobile-destructive-actions`. Edits the same files as: `enlarge-mobile-touch-targets`, `polish-mobile-details`; do not run them in parallel.

## Why

A local game on mobile ends with one line, "Player X wins!", and two different save buttons, without a summary or rematch. `HistoryScreen` joins the phone's matches and the cloud's without comparing them, so a game saved in both places can be listed twice. Online matches stored by the server are also saved on the phone, so they can be affected too. History says "X wins" instead of Victory or Defeat, and Account shows "X_WINS". The duplicates were found in the code and have not been reproduced.

## What Changes

- Show the same result summary as the other apps after a local game: winner, boards, moves and duration, with Rematch and Home.
- Offer one Save action that uses the cloud when signed in and the phone otherwise.
- List each match once in History.
- Show results from the player's side: Victory, Defeat or Draw; local two-player games name the winner.

## Non-goals

- Replays on mobile.

## Acceptance Criteria

- A finished local game offers Rematch, Save and Home.
- A match stored on the phone and in the cloud appears once.
- No screen shows `X_WINS`.
- `pnpm typecheck` and `pnpm test` pass in `apps/mobile`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `mobile-native`: match summary and history entries.

## Impact

- `LocalPlayScreen`, `OnlineResultView`, `HistoryScreen`, `AccountScreen`, `useOnlineResultSave`, `storage.service`
