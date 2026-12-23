# Challenge a friend

## Why
Seeing that a friend is online leads nowhere: playing with them means opening a private room and sending its code through another app. The phone does not even show who is online.

## What Changes
- A player challenges an online friend to 3, 5 or 10 minutes. The friend sees a card while the app is open and accepts or says "Not now". The match starts by itself, rated.
- A challenge lasts 60 seconds, there is one per player at a time, and a "Not now" is respected for a minute.
- The phone shows who is online and shares its own presence. A friend's sheet shows their rating, position and the record between both.
- The desktop app gets the friend presence that the web already had, which challenges need.
- No push notifications: a challenge only arrives with the app open.

## Impact
- Specs: `cloud-backend`, `multiplayer`, `mobile-native`.
- Database: one migration, `20261223000001_friend_challenges.sql`, to apply before releasing the clients.
- Code: `packages/game-core` (shared flow), `apps/mobile`, `apps/web`, `apps/desktop`.
