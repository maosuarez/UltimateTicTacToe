## Context

The Web application (`apps/web`) is built with Next.js App Router and Zustand stores, designed to replicate the desktop application's rich visual experience. Currently, several views are simplified or misconfigured:
- Ranking queries don't robustly map Supabase `profiles` / `user_stats` relational joins.
- Private statistics queries trigger without checking for an active authenticated session.
- The sidebar contains redundant "History" and "My Profile" links in the Game section.
- Settings view is missing, Play view lacks the desktop idle card and 3-column board, Create and Join views are cramped, Lobby lacks the ping-pong idle animation, and central viewport CSS creates narrow, off-center columns.

## Goals / Non-Goals

**Goals:**
- Connect Global Ranking to live Supabase data with fallback statistics and dynamic rank computation.
- Guard personal statistics to load only when an active authenticated session exists.
- Clean up sidebar Game navigation to: Home (`/`), Play (`/play`), Create Game (`/create`), Join Game (`/join`), and Current Lobby (`/lobby`).
- Implement `/settings` route using desktop `ViewSettings` and wire the sidebar gear icon to it.
- Port desktop `ViewGame` (including the animated "No Active Game" empty state and 3-column active match layout) to `/play`.
- Port desktop `ViewCreate` and `ViewJoin` (with 6-cell code input, room filters, and live room table) to `/create` and `/join`.
- Port desktop `ViewLobby` with the signature bouncing ping-pong ball CSS keyframes to `/lobby`.
- Fix `globals.css` layout so wide pages expand up to 1080px and the login card centers horizontally and vertically.

**Non-Goals:**
- Making any modifications to `apps/desktop` (Desktop remains untouched SSOT).
- Modifying Supabase schema, RLS policies, or backend Edge Functions.

## Decisions

### 1. Robust Supabase Ranking Data Mapping
- **Choice**: In `supabaseService.stats.getGlobalRanking`, handle `row.user_stats` whether returned as an array (`Record<string, unknown>[]`) or object (`Record<string, unknown>`), defaulting to zeroed statistics if null.
- **Rationale**: Prevents runtime errors on new users who haven't finished a match yet, ensuring reliable live leaderboard display.

### 2. View Component Organization in Next.js
- **Choice**: Structure web pages (`/play`, `/create`, `/join`, `/lobby`, `/settings`, `/ranking`) by adapting the desktop view components directly into client-side Next.js route components.
- **Rationale**: Guarantees pixel-level parity with Desktop while maintaining idiomatic Next.js App Router routing.

### 3. Sidebar Taxonomy Streamlining
- **Choice**: Remove `/history` and `/profile` from the primary Game navigation list. Access to profile and history is preserved through the sidebar footer user avatar and dedicated account routes.
- **Rationale**: Keeps the Game section focused strictly on initiating and managing matches (Home, Play, Create, Join, Lobby).

### 4. Centering and Responsive Width Architecture
- **Choice**: Replace restrictive `.page` width definitions with modular max-width containers (e.g., `maxWidth: 1080` for Create/Join/Settings, full width for 3-column `.game-grid`, and `display: grid; place-items: center; min-height: 100vh;` for the Auth shell).
- **Rationale**: Eliminates the narrow column effect while preserving readability and high-density information architecture.

## Risks / Trade-offs

- **[Risk]** Next.js SSR hydration mismatches on dynamic animations or localStorage items.
  - **Mitigation**: Use `'use client'` on all interactive pages and wrap client-specific state (e.g. templates, preferences) in `useEffect` or lazy initializers.
- **[Risk]** Real-time room subscriptions leaking on navigation.
  - **Mitigation**: Return Supabase channel unsubscribe callback inside `useEffect` cleanup.
