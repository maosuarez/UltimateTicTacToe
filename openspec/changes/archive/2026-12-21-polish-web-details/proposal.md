# Proposal

> Priority: **P2**. Source: web app review 2026-12-18. Order: 12 of 13 (web review set). Depends on: `make-web-accessible`. Edits the same files as: `add-web-phone-layout`, `complete-web-spanish-translation`; do not run them in parallel.

## Why

Small visual and browser details make the web app feel unfinished. Icons inside buttons sit above the text because `.btn` has no flex alignment. Links styled as buttons are underlined on some pages (for example "Home" on Friends). Every page except the 404 has the same tab title. The 404 page uses the framework default. Fonts load through a CSS `@import` from Google, which delays the first render and sends visitor IPs to a third party.

## What Changes

- Align icons and text in all buttons with one CSS rule, and remove underlines from button links.
- Give each page its own translated tab title.
- Add a 404 page in the app's style, visible without signing in.
- Host the fonts with the app using `next/font`.
- Remove repeated or false information from the match panel: "Local" twice, "0 ms" and "Zero latency".
- Correct misleading details found in the design review: the resign text that says both players are defeated, the title "Match is about to begin" in a lobby without a room, the online dot that Ranking and Profile always show, and "vs opponent" shown twice with an empty board in Saved Replays.

## Non-goals

- A redesign.
- Search engine optimization beyond titles.

## Acceptance Criteria

- Icons and text are vertically centered in every button variant.
- The resign text says that only the player who resigns loses, and the online dot appears only when the real state is known.
- Each route shows its own title in English and Spanish.
- An unknown address shows the app's 404 page, signed in or not.
- No request goes to `fonts.googleapis.com` or `fonts.gstatic.com`.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: page titles, not-found page and self-hosted fonts.

## Impact

- `apps/web/src/app/globals.css`, `layout.tsx`, a new `not-found.tsx`, `AuthGuard.tsx`
- `apps/web/src/components/ui/Icon.tsx` and the match panel
