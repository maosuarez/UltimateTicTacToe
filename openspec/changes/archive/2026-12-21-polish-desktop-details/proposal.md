# Proposal

> Priority: **P2**. Source: design review of the three apps 2026-12-18. Order: 11 of 20 (design review set). Depends on: `fix-theme-and-control-states`, `show-real-desktop-match-status`. Edits the same files as: `complete-desktop-spanish-translation`; do not run them in parallel.

## Why

Some desktop controls do nothing, and several small details are wrong. In Saved Replays, Rename, the red x and Import PGN have no action, and neither does More options in Friends. History describes filters that do not exist. Avatars in Ranking and Profile always show a green online dot. Home shows ranking placeholders forever when loading fails, and some errors show raw database text. Continue with GitHub sticks out of the login form, and "Open" in the match Overview is covered by its bar. A lobby without a room says "Match is about to begin".

## What Changes

- Remove controls without an action until the feature exists.
- Match the History text to what the page does.
- Show the online dot only where the real state is known.
- Show readable errors with Retry instead of endless placeholders or database text.
- Fix the login buttons, the Overview bar and the empty lobby title.

## Non-goals

- Building replay renaming, deletion or import, or History filters.

## Acceptance Criteria

- Every visible button on desktop does something.
- A failed request shows a short message and Retry.
- At 1280x720 nothing sticks out of its container on the reviewed screens.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/desktop`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: no inactive controls, readable errors.

## Impact

- `ReplaysPage`, `FriendsPage`, `HistoryPage`, `RankingPage`, `ProfilePage`, `HomePage`, `LobbyPage`, `GamePage`, the login page and `Avatar` in `apps/desktop/src`
