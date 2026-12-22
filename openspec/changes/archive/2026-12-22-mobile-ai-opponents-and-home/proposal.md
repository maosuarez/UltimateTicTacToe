## Why
The mobile home screen offered only three plain text cards, showed nothing of the game, and had no way to play alone. Desktop has AI opponents; mobile did not, because the specs kept the engine out of it and asked for a server-side engine instead.

## What Changes
- Mobile gets the three built-in bots of desktop (Flattie, Tactician, Strategist), computed on the phone. They work offline and cost no server time.
- This replaces the earlier decision that mobile needed a server-side engine. The owner chose the on-device port; web stays without AI.
- The search is a TypeScript port in `apps/mobile/src/services/ai`. Shared packages still hold no AI logic. `test-vectors/ai-moves.json`, run by both the Rust and the mobile tests, keeps the two engines choosing the same moves.
- The home screen shows a small board that plays a game by itself, and one card per way to play.

## Out of scope
- Custom models from the AI Builder and Python agents on mobile.
- AI on web.
