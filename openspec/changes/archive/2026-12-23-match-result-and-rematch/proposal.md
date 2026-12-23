# Match result and rematch

## Why
The mobile result screen lists figures and offers one way out. It should celebrate the end of the match and lead to the next one: the same rival, somebody new, or a harder level. Online there is no rematch at all, and on desktop the button starts a local game instead.

## What Changes
- Mobile shows one animated result in every mode: the final board with its winning line, the score, how it ended and, when rated, the ELO.
- The main action depends on the match: Rematch, Accept rematch, or Level up after beating a bot.
- Mobile saves every finished match by itself.
- Online matches can be played again when both players ask for it, on mobile, web and desktop. The sides change each time.
- Resigning against a guest now tells the guest.

## Impact
- Specs: `mobile-native`, `multiplayer`, `ui-design-system`.
- Code: `packages/game-core`, the online hook and stores of the three apps, the mobile result components, the web and desktop result dialog.
- No database change: a rematch is a new match created with `start_online_match`.
- Compatibility: versions without rematch ignore the request; the player who asked is told that nobody answers.
