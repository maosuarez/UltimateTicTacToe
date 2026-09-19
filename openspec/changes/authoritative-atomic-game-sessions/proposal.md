## Why

Current online multiplayer matches rely heavily on client-side state coordination and local timer intervals (`setInterval` in the client), creating vulnerabilities to clock desynchronization, client-side tampering, and loss of state when users switch browser tabs, close the application, or experience temporary network drops. Furthermore, matches cannot currently be resumed across multiple devices or reloads under the same account, and match resignation is handled locally without guaranteed atomic cloud synchronization.

To deliver a secure, robust, chess-platform-grade experience (like Lichess/Chess.com), online matches must be atomic, server-authoritative, time-controlled by trusted server timestamps, resilient to tab/app backgrounding, and resumeable seamlessly across devices for the same authenticated user account.

## What Changes

- **Server-Authoritative Game Clock & Anti-Cheat**: Timers are computed using authoritative server timestamps on each turn transition rather than relying on unverified client-side intervals. Prevents clock freezing when tabs are inactive, backgrounded, or manipulated. Timeout flag falls are authoritatively detected and finalized.
- **Atomic Move Execution & State Consistency**: Online moves are validated and committed atomically with monotonic move indexing and concurrency guards, preventing duplicate or out-of-order move execution.
- **Synchronized Resignation & Surrender Handling**: Resigning a match triggers an immediate atomic update on the backend, recording the concession and notifying both players with proper rating and outcome resolution.
- **Active Match Persistence & Lifecycle Tracking**: Active online matches maintain continuous state in Supabase (`matches` and `match_moves` or active match state), recording remaining time banks, active player, and turn start timestamps.
- **Cross-Device & Multi-Session Match Resume**: Authenticated players returning after a reload, navigation change, or signing in from another device automatically discover their active in-progress match and resume state seamlessly without loss of time or board progression.

## Capabilities

### New Capabilities
<!-- None: capabilities fit existing architectural domains -->

### Modified Capabilities
- `multiplayer`: Add requirements for server-authoritative clock synchronization, anti-cheat time validation, atomic move dispatch, remote resignation protocol, and cross-device match resumption.
- `cloud-backend`: Add database schemas, RPC functions, and RLS policies for active match persistence, atomic move processing with server timestamping, and active match recovery by user account.
- `game-engine`: Add game termination rules and state transitions for timeout (flag fall) and player resignation as first-class match termination reasons.

## Impact

- **Database / Supabase**: New RPC function(s) or table schema extensions for active matches, atomic move validation, server-side clock tracking, and active match lookup.
- **Frontend Stores & Hooks**: Updates to `useOnlineGame`, `useGameStore`, `useMatchStore`, `useActiveMatchGuard`, and `network.store` to sync with authoritative server timestamps, support reconnects, and handle remote surrender.
- **Transport & Networking**: Updated WebSocket / Realtime payloads in `IGameTransport` and `ws.service` / Supabase Realtime to carry server timestamps, time remaining banks, and surrender events.
- **UI Components**: Updated player cards, timer displays, connection banners, and resignation confirmation modals across web and desktop apps.
