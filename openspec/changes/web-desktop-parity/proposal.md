## Why
The desktop screens were redesigned and the web, which shares most of them, still showed the previous ones.

## What Changes
- History, ranking, profile, achievements, friends, create, match, replay, lobby and account settings have the desktop design and options on the web.
- History and Saved Replays are one screen; `/replays` leads to `/history`, and `/account` to the account settings.
- Online resignations always ask, as on desktop: they are a loss for real.
- The styles of the shared screens live in `packages/ui/src/screens.css`, used by both apps.
- On phones the match shows the players, the board and the actions first; the moves and the chat follow.

## Out of scope
- Playing against bots, tournaments and agents, which only exist in the apps.
