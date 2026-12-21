# Proposal

> Priority: **P1**. Source: owner request and design review of the three apps 2026-12-18. Order: 20 of 20 (design review set). Depends on: `restore-guest-session-on-reload`, `fix-desktop-dialog-backgrounds`, `show-mobile-errors-and-retry`. Edits the same files as: `polish-web-details`, `polish-desktop-details`, `add-web-phone-layout`, `enlarge-mobile-touch-targets`; do not run them in parallel. Run before the three translation changes.

## Why

The owner finds the empty screens boring, mainly Saved Replays, Friends and the public games list. Saved Replays and Friends show one line of small grey text ("No saved replays yet", "You haven't added any friends yet") on an otherwise blank page. The public games list shows two lines under the headers of an empty table. Only History has an icon, and none of them offers an action. These are the first screens a new player sees. Web and desktop have the same problem, and mobile shows plain text too.

The public games page on web and desktop also has no error state, so a failed request looks like "No public games available".

## What Changes

- Add one shared empty state design: a small illustration made from the game's own board, X and O, a friendly title, one helpful sentence, and one or two actions.
- **Saved Replays:** a mini board that replays a short sample game. Actions: Play a game, and See history when the player has matches.
- **Friends:** an X and an O looking for each other across a board. Actions: Add friend, and invite by copying the player's username. Suggested players appear in the main area when there are any.
- **Public games:** a board with one empty seat. Actions: Create a public game, and Play locally while waiting. The table headers are hidden, and the list keeps updating so that a new room appears by itself.
- Use the same design for History, recent matches on Home, the sidebar friends list, Ranking, and saved models and tournaments on desktop, in a compact size where space is small.
- Give searches and filters without results their own message with Clear filters, and failed requests an error with Retry.

## Non-goals

- New features such as matchmaking, or invitations by email or link.
- Stock illustrations, image files or a new animation library.
- Changing screens that have data.

## Acceptance Criteria

- Saved Replays, Friends and public games show the illustration, the text and a working main action on web, desktop and mobile where the screen exists.
- The design fits at 360, 768, 1280 and 1440px in both themes, without sideways scrolling.
- With reduced motion, the illustrations do not move.
- A filter without results and a failed request never show the "nothing here yet" design.
- All texts exist in English and Spanish on web and desktop.
- The type checks and tests pass in the three apps.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ui-design-system`: shared empty states.

## Impact

- New `EmptyState` component and illustrations in `apps/web/src/components/ui` and `apps/desktop/src/components/ui`; the existing `apps/mobile/src/components/ui/EmptyState.tsx`
- Web: `replays`, `friends`, `join`, `history` and `ranking` pages, Home and `Sidebar`
- Desktop: `ReplaysPage`, `FriendsPage`, `JoinPage`, `HistoryPage`, `RankingPage`, `HomePage`, the sidebar in `App.tsx`, `ModelLibraryModal`, `ModelPicker`, `OnlineTournamentLobby`
- Mobile: `FriendsScreen`, `HistoryScreen`, `RankingScreen`, `PublicRooms`
