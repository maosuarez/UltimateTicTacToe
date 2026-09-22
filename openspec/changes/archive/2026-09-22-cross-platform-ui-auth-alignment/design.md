## Context

Desktop (`apps/desktop`) is the established source of truth for UX, layout, and visual presentation in Ultimate Tic Tac Toe. Currently, `apps/web` (Next.js) and `apps/mobile` (React Native) have functional and styling regressions:
- Web `Mark.tsx` omits `.mark` CSS classes, causing flex misalignment and squashing the sample `MetaBoard` against cell floors.
- Web and mobile allow unauthenticated users to access inner screens without an initial login/register/guest gate.
- Web navigation lacks several desktop categories and routes (`/create`, `/join`, `/lobby`, settings modal, sign-out dialog).
- Mobile board layout applies redundant nested margins and internal padding, rendering sub-board cells too small for mobile touch targets.

## Goals / Non-Goals

**Goals:**
- Fix Web `Mark.tsx` and `MetaBoard.tsx` rendering to guarantee pixel-perfect vertical centering and icon alignment matching desktop.
- Introduce an application-level Auth Guard in `apps/web` and `apps/mobile` that forces a Login/Register/Guest entry screen prior to accessing any match or account features.
- Persist sessions for registered users (via Supabase token storage) across page reloads and browser sessions, while supporting guest access with appropriate non-ranked restrictions.
- Expand `apps/web` navigation and routing to achieve 1:1 parity with desktop (Home, Play, Create, Join, Lobby, History, Profile, Achievements, Ranking, Friends, Replays, Settings modal, and Sign-out confirmation dialog).
- Port `ViewLogin` to `apps/web` with full desktop feature parity (tabs, live username availability check, password strength meter, remember-me toggle, guest flow).
- Redesign `Board.tsx` and `SubBoard.tsx` in `apps/mobile` to be full-bleed and maximize cell touch targets on mobile displays.
- Add an auth screen to `apps/mobile` using unified design tokens (`@ultimate-tricki/ui`).

**Non-Goals:**
- Modifying `apps/desktop` or changing desktop behavior/styling (desktop remains strict SSOT).
- Introducing native AI opponents on web or mobile (AI engine remains desktop-only per architecture).
- Modifying backend Supabase schema or RLS policies.

## Decisions

### 1. Web Root Auth Gate Component (`AuthGuard`)
- **Choice**: Wrap the main web application layout in a client-side `AuthGuard` / `AppShell` component that checks `authChecked` and `isAuthenticated` (`session` or `isGuest`).
- **Rationale**: Next.js App Router renders pages dynamically; having a single top-level client shell ensures consistent auth state resolution without flashing protected content.
- **Alternatives Considered**: Next.js Middleware route blocking (rejected because guest mode is client-side state in localStorage and doesn't require server cookie validation).

### 2. Parity Route Structure in `apps/web`
- **Choice**: Create dedicated pages `/create`, `/join`, `/lobby` mirroring desktop's `ViewCreate`, `ViewJoin`, and `ViewLobby`, connected to `useOnlineGame` and transport services.
- **Rationale**: Keeps Next.js URL navigation deep-linkable and organized while matching desktop screen states and workflows.

### 3. Web Sidebar Footer & Modal Management
- **Choice**: Incorporate settings modal and sign-out confirmation dialog into the web layout/shell state, triggered from the updated `Sidebar` footer.
- **Rationale**: Matches desktop layout precisely (avatar, name, ELO badge, settings gear, sign-out button) and prevents accidental instant sign-outs.

### 4. Mobile Board Touch Target Optimization
- **Choice**: Remove internal `padding: '5%'` from mobile `SubBoard` and reduce outer board padding from `10` to `4`, expanding cells to fill 100% of the available width with minimal inter-cell gaps (`gap: 3`).
- **Rationale**: Mobile screens have limited physical surface area; maximizing the cell pressable area prevents misclicks and improves user experience.

### 5. Mobile Auth Screen (`LoginScreen`)
- **Choice**: Implement a clean React Native `LoginScreen` supporting Sign In, Sign Up, and Guest mode, gating the navigation stack before `HomeScreen`.
- **Rationale**: Mirrors the web/desktop security model without overwhelming mobile users with unnecessary complexity.

## Risks / Trade-offs

- **[Risk]** Unauthenticated web links directly hitting `/play` or `/online` before session verification.
  - **Mitigation**: `AuthGuard` checks session status on mount and renders a loading spinner until auth is confirmed, redirecting unauthenticated attempts to the login view.
- **[Risk]** Mobile keyboard handling obscuring input fields during registration.
  - **Mitigation**: Use `KeyboardAvoidingView` or scrollable container in `LoginScreen`.
- **[Risk]** Web styles diverging between CSS modules / global CSS and shared tokens.
  - **Mitigation**: Reuse `@ultimate-tricki/ui` color definitions and enforce `.mark` styling in `globals.css`.
