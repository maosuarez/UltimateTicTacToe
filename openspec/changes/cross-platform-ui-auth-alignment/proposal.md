## Why

The Web (`apps/web`) and Mobile (`apps/mobile`) applications currently diverge from Desktop (`apps/desktop`), which serves as the primary source of truth (SSOT). Key regressions and discrepancies include:
1. **Visual regressions on Web**: The sidebar logo miniature MetaBoard sample icon is misaligned and crushed at the bottom due to missing SVG alignment classes in `Mark.tsx`.
2. **Missing Auth Gate**: Both Web and Mobile permit unauthenticated navigation without first requiring the user to sign in, register, or explicitly proceed as a Guest (with session persistence for registered users).
3. **Feature and Navigation Parity Gap**: Web lacks the complete navigation taxonomy and capabilities present in Desktop (Create Game, Join Game, Current Lobby, Saved Replays, Friends, Global Ranking, Achievements, settings gear, and session sign-out confirmation modal).
4. **Mobile Layout & Design Gaps**: Mobile sub-board cells have excessive outer margins making them diminutive and hard to tap, rather than filling the available viewport width/height, while needing strict adherence to the unified design system tokens.

Aligning Web and Mobile with Desktop guarantees a cohesive multi-platform user experience while keeping Desktop untouched as the gold standard.

## What Changes

- **Web Sidebar Alignment & MetaBoard Display**: Fix `Mark.tsx` SVG styling and container classes in Web to ensure the header miniature MetaBoard displays perfectly centered without vertical squash.
- **Mandatory Auth Gate (Web & Mobile)**:
  - Intercept initial application load on Web and Mobile: require active authentication (registered account session) or explicit Guest mode initiation before accessing any game or account views.
  - Persist credentials/tokens across sessions for registered users (via Supabase auth session storage); guests start in ephemeral guest mode or re-prompt per session according to the auth policy.
- **Web Navigation and UI Parity with Desktop**:
  - Update Web sidebar navigation to match Desktop:
    - *Game Section*: Home (`/`), Play (`/play`), Create Game (`/create`), Join Game (`/join`), Current Lobby (`/lobby`), History (`/history`), My Profile (`/profile`).
    - *Account Section*: Achievements (`/achievements`), Global Ranking (`/ranking`), Friends (`/friends`), Saved Replays (`/replays`).
    - *Sidebar Footer*: User avatar, display name, ELO rating (or Guest indicator), Settings modal trigger, and Sign Out button with confirmation modal.
  - Bring `ViewLogin` component parity to Web (`apps/web`): tabbed interface (Sign In, Create Account, Guest), real-time username availability check, password strength meter, and Remember Me toggle.
- **Mobile UI & Auth Parity**:
  - Implement full-width responsive sub-board grid scaling on mobile, eliminating redundant nested padding/margins so cells maximize available screen area for optimal touch ergonomics.
  - Enforce initial Auth Gate (Sign in, Sign up, Guest mode) on mobile launch before entering gameplay or account screens.
  - Align mobile theme color tokens with the design system palette (`@ultimate-tricki/ui`).
- **Desktop Invariant**:
  - `apps/desktop` remains the strict Source of Truth and is not modified in this change.

## Capabilities

### Modified Capabilities
- `web-distribution`: Add requirements for mandatory authentication / guest gate before access, full sidebar and screen navigation parity with desktop, and identical auth modal flows.
- `mobile-native`: Add requirements for full-bleed responsive board scaling maximizing touch targets, initial authentication/guest gate, and color token alignment with the design system.
- `ui-design-system`: Add requirements for cross-platform board miniature rendering consistency (`MetaBoard` / `Mark`) and full viewport utilization across mobile and desktop/web breakpoints.

## Impact

- **Affected Apps**:
  - `apps/web`: Layout, Sidebar, authentication guards, login modal, game/lobby routes (`/create`, `/join`, `/lobby`, `/play`).
  - `apps/mobile`: Navigation flow, initial auth screen gate, `Board.tsx`, `SubBoard.tsx` styling and sizing.
  - `packages/ui` / styles: Ensure token and `.mark` CSS consistency across web and mobile targets.
- **Backend / Services**: Supabase auth session initialization and guest mode state handling reuse existing contracts without schema breaking changes.
