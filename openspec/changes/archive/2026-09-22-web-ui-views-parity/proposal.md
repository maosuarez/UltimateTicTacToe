## Why

The Web application (`apps/web`) has several UX and functional discrepancies compared to the Desktop application (the project's Source of Truth):
1. **Static / mock Ranking & Unconditioned Stats**: Global Ranking needs to be fully dynamic from the Supabase database, and user stats must only load when an authenticated session exists.
2. **Sidebar Clutter in Game Section**: The web sidebar incorrectly includes "History" and "My Profile" under the Game section.
3. **Missing / Degraded Core Views**:
   - Settings view is not accessible from the sidebar gear icon.
   - The `/play` route lacks the desktop "No Active Game" idle state and full 3-column game board view.
   - `/create` and `/join` are narrow, constrained forms instead of full-featured desktop-parity views with wide grids, filters, and real-time room listings.
   - `/lobby` lacks the signature animated X vs O bouncing ball idle animation.
4. **Layout Narrowness & Centering Regressions**: The web main container constrains content to narrow centered columns and leaves the login card misaligned/uncentered against the viewport.

This change delivers 100% view, animation, and layout parity for the Web application against Desktop without altering Desktop.

## What Changes

- **Dynamic Database-Driven Global Ranking**:
  - Connect `useRanking` and `getGlobalRanking` to fetch live profile data and user stats from Supabase with robust join schema handling and dynamic win-rate calculation.
  - Guard user stats loading: only fetch personalized stats for authenticated users; guests/unauthenticated users receive clean fallback indicators without failed network calls.
- **Sidebar Navigation Streamlining**:
  - Remove "History" and "My Profile" from the `Game` section in `Sidebar.tsx`.
  - Retain Game section as: Home (`/`), Play (`/play`), Create Game (`/create`), Join Game (`/join`), Current Lobby (`/lobby`).
  - Retain Account section as: Achievements (`/achievements`), Global Ranking (`/ranking`), Friends (`/friends`), Saved Replays (`/replays`).
- **Settings View Parity**:
  - Implement `/settings` route matching desktop `ViewSettings` (Appearance, Audio, Gameplay, Accessibility, Account, Developer sections with theme, color toggles, and audio sliders).
  - Configure the sidebar footer gear button to navigate to `/settings`.
- **Play Page Parity & Empty State**:
  - When no game is active on `/play`, render the desktop animated "No Active Game" card featuring animated SVG grid lines, blue/red piece appearance, and direct "Create Game" / "Join Game" action buttons.
  - When a game is active, render the full 3-column desktop layout (player cards, move history, board, and chat/status).
- **Create Game View Parity**:
  - Expand `/create` to full desktop parity: 2-column wide layout with step-based cards for Game Mode, AI Difficulty, Time Control, and sticky Summary panel with keyboard shortcuts (`Ctrl+Enter`, `Esc`).
- **Join Game View Parity**:
  - Expand `/join` to full desktop parity: 6-cell interactive code input box, category filters (All, Blitz, Rapid, Ranked), host search input, and real-time live room table subscribing to Supabase changes.
- **Lobby View & Signature Animation Parity**:
  - Add the signature animated ping-pong idle animation (`piece-enter-l`, `piece-enter-r`, `ping-ball`, `x-react`, `o-react`) on `/lobby` when waiting for match configuration.
- **Central Layout & Centering Architecture**:
  - Overhaul `globals.css` layout rules (`.main`, `.page`, `.app`, and `is-fullscreen` login container) so pages take proper responsive width (up to 1080px) and the login container is vertically and horizontally centered on all viewports.

## Capabilities

### Modified Capabilities
- `web-distribution`: Add requirements for dynamic database rankings, auth-gated stats, streamlined sidebar navigation, `/settings` route, and complete view parity for `/play`, `/create`, `/join`, and `/lobby`.
- `ui-design-system`: Add requirements for responsive central viewport utilization, full-screen login card centering, and signature lobby ping-pong idle animations.

## Impact

- **Affected Files**:
  - `apps/web/src/app/` (`layout.tsx`, `page.tsx`, `play/page.tsx`, `create/page.tsx`, `join/page.tsx`, `lobby/page.tsx`, `ranking/page.tsx`, `settings/page.tsx`, `globals.css`).
  - `apps/web/src/components/layout/Sidebar.tsx`.
  - `apps/web/src/services/supabase.service.ts` and `apps/web/src/hooks/useRanking.ts`.
- **Zero Impact on Desktop**: `apps/desktop` remains the untouched gold standard.
