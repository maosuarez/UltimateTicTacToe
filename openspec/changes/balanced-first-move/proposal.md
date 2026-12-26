## Why

Whoever created an online room always played X, and so did the person in every game against a bot. X moves first, which is often an advantage, so it always went to the same player.

## What Changes

- The side is drawn for every new match: online on desktop, web and mobile, and against bots on desktop and mobile. Runs still happen, but a player who has opened more often is less likely to open again, so the totals stay even.
- Online the host draws when the rival joins, looking at both players' totals, and the lobby shows the result before the match starts.
- Games against a bot, rematches included, can start with the bot's move. They are stored with the account on the side it played.
- A first move made while the match is still being created on the server is stored once it exists. Before, the server could not follow such a match.

## Impact

- Specs: `multiplayer`, `ai-engine`, `mobile-native`.
- Code: `packages/game-core/src/openingBalance.ts`; `opening.store`, `useOnlineGame`, `network.store` in the three apps; `gameStore` and saving in desktop and mobile; the match and result views of local games on mobile.
- Wire: optional `openingBalance` in `player_joined`; the sides travel in `room_state`, as before. No database change.
- Compatibility: with an older version on either side the host is X, as before.
- Limits: the totals are kept per device. An online rematch still swaps the sides. Two people sharing one device still choose who is X.
