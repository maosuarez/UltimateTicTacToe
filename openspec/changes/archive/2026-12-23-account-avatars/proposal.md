## Why

An avatar can be chosen in Profile on web and desktop, but no other view of those apps draws it, and mobile cannot choose one at all. Players see initials everywhere. The 12 old presets also look childish for the app.

## What Changes

- 24 new player figures (12 animals, 12 helmets) shared by desktop, web and mobile. The 12 old presets are no longer offered, but an account that chose one keeps it.
- An account without a choice gets one of the 24 figures, derived from its id: the same on every device, with no database change.
- Every view that shows a player shows that avatar: match, result, lobby, chat, friends, ranking, home, history, public rooms, sidebar and profile. Avatars are rounded squares everywhere.
- Mobile can choose the avatar from Profile. Web and desktop show an edit mark on the picture.
- **BREAKING**: the picker no longer accepts the address of any image, and pictures from other addresses are not loaded. Now that rivals see the avatar, a free address could show them anything, and would reveal who is looking. Photos from Google and GitHub stay.

## Impact

- Spec: `ui-design-system`.
- Code: `packages/ui` (avatars), `Avatar` and the views with players in the three apps, a store of avatars by account id in web and desktop.
- No migration: `profiles.avatar_url` already belongs to the account.
