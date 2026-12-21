# Proposal

## Why

`apps/mobile` only offered Home, Local PvP, a basic Online screen and Account, so mobile players lacked the ranking, friends, history, profile and achievements that desktop and web provide. Its online mode was a plain peer relay with no clock, resignation or disconnect handling, which made it inconsistent with the server-authoritative online mode already shipped on web.

## What Changes

- Add six mobile views: **Ranking**, **Friends**, **History**, **Profile**, **Achievements** and **Settings**, reachable from a bottom tab bar (Play, Ranking, Friends, History, Profile) hidden during active matches.
- History merges local matches with cloud matches when signed in; Friends, Achievements and Profile require an account and show a sign-in prompt to guests.
- Bring mobile online multiplayer to parity with web: server-authoritative clock, resignation, timeout and abandonment handling, public-room discovery, time-control selection, in-room chat, reconnection indicator and a result screen with the termination reason.
- Mobile finished online matches are saved to local history, and to the cloud when the session is authenticated and the match was not server-authoritative.
- Extend the mobile Supabase service with profile, stats, achievements, friends and online-match RPC access (same contracts as web).

## Non-goals

- AI opponents on mobile (still excluded).
- Profile editing, avatar picker and theme switching on mobile.
- Push notifications and friend presence.

## Capabilities

### New Capabilities

### Modified Capabilities
- `mobile-native`: adds the tab navigation, the six social/account views and mobile online-result persistence.
- `multiplayer`: states that mobile clients take part in the server-authoritative clock, resignation and abandonment flows and public-room discovery.
