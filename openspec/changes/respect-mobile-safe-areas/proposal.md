# Proposal

> Priority: **P0**. Source: design review of the three apps 2026-12-18. Order: 8 of 20 (design review set). Depends on: none. Edits the same files as: `handle-android-back-button` (`App.tsx`); do not run them in parallel.

## Why

The mobile app uses `SafeAreaView` from `react-native`, which does nothing on Android and is deprecated. Titles are likely to sit under the status bar, and the tab bar under the gesture bar. In addition, no screen moves its fields above the keyboard, and Login, Account and the lobby do not scroll, so fields and buttons can be covered.

This was found by reading the code and has not been reproduced on a device.

## What Changes

- Use `react-native-safe-area-context` for the top and bottom insets.
- Keep the focused field visible above the keyboard, and make long screens scroll.

## Non-goals

- Landscape layout.

## Acceptance Criteria

- On Android and iOS phones with a notch or a gesture bar, no text or button is under the system bars.
- On a 360x640 screen with the keyboard open, the focused field and the submit button can be reached on every form.
- `pnpm typecheck` and `pnpm test` pass in `apps/mobile`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `mobile-native`: safe areas and keyboard.

## Impact

- `apps/mobile/App.tsx`, `TabBar`, `ScreenHeader`, `LoginScreen`, `AccountScreen`, `LocalPlayScreen`, `RoomLobby`, `ChatPanel`
- New dependency: `react-native-safe-area-context`, in the version that Expo selects
