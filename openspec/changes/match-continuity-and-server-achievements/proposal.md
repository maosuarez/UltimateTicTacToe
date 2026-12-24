## Why

Achievements were meant to be awarded by the clients, no client did it, and any client could have awarded itself anything. A match being played on the phone could not be seen or continued properly on the computer, a second match could be started meanwhile, and a player could join their own public room from another device.

## What Changes

- The server awards every achievement when a match is stored, with the same rules for all apps, and the clients only announce what is new. Matches already stored count, with their own dates.
- Clients can no longer insert into `user_achievements`, nor add moves to matches that are not theirs or that the server recorded.
- The apps report the time zone of the device to a private table, for the achievements about the hour and the country.
- While an account is in an online match, its other devices say so, start nothing else, and can continue it; the device that had it lets go. The mobile app can resume matches.
- A match the server refuses because somebody is already playing is cancelled with an explanation instead of being played unrecorded.
- Nobody sees or joins their own room.
- The server settles matches that both players left, so that nobody stays blocked.

## Impact

- Specs: `cloud-backend`, `multiplayer`.
- Database: `20261224051211_server_achievements.sql`, `20261224051234_one_live_match.sql`. Both work with the versions already installed.
- Code: `packages/game-core/src/liveMatch.ts`; `useOnlineGame`, `liveMatch.store`, `achievementNews.store`, `LiveMatchNotice` and `AchievementToast` in the three apps. Privacy policy.
- Limits: matches against a bot are played and reported by the app, so the server trusts their moves. Only online matches between two signed-in players live on the server and can change device.
