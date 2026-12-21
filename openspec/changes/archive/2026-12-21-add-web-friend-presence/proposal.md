# Proposal

> Priority: **P2**. Source: web app review 2026-12-18. Order: 11 of 13 (web review set). Depends on: none.

## Why

Friends always appear offline. `getFriends` hardcodes `onlineStatus: 'offline'` and the Spanish text "Sin conexión", even when the interface is in English. The sidebar's online count, its "No friends online" message and the grouping on the Friends page can therefore never change.

## What Changes

- Share online, away and offline status between accepted friends in real time.
- Only the user and their accepted friends can see the user's status.
- Move status texts from the service to translated interface text.
- Remove the friend row's "More options" button, which does nothing, or connect it to Remove friend.

## Non-goals

- Inviting a friend to a match; the disabled Invite button is hidden until that exists.
- Last-seen times or an invisible mode.
- Presence on desktop and mobile. Their users appear offline until they adopt the same channel.

## Acceptance Criteria

- With two friends signed in on web, each sees the other online within 5 seconds, and offline within 60 seconds of closing the last tab.
- A user who is not an accepted friend cannot subscribe to the status.
- Removing a friend ends access on both sides.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `cloud-backend`: adds friend presence and its access rule.

## Impact

- A new migration with access policies for Realtime messages
- `apps/web/src/services/supabase.service.ts`, `src/stores/friends.store.ts`, `src/hooks/useFriends.ts`
- Sidebar and Friends page
