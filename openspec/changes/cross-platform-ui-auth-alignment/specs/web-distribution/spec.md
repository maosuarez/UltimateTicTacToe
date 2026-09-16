## ADDED Requirements

### Requirement: Mandatory Web Authentication and Guest Gate
The web application SHALL enforce an initial authentication gate before allowing access to any gameplay or account views. If the user does not possess an active authenticated session or has not explicitly chosen to enter as a guest, the web application SHALL display the authentication view exclusively.

#### Scenario: Unauthenticated initial visit
- **GIVEN** a user opens `apps/web` without an active Supabase session or guest token
- **WHEN** the application completes session verification
- **THEN** only the Login / Registration / Guest screen is rendered, blocking access to all game routes and navigation items.

#### Scenario: Persistent authenticated session
- **GIVEN** a registered user who previously signed in with "Remember me" enabled
- **WHEN** they reopen `apps/web`
- **THEN** the active Supabase session is automatically restored and the user enters directly into the Home view.

#### Scenario: Guest mode entry
- **GIVEN** an unauthenticated user on the login screen
- **WHEN** they submit the Guest form with a display name
- **THEN** a guest session is established and they are redirected to the Home dashboard with unranked permissions.

### Requirement: Web Sidebar Navigation and Action Parity with Desktop
The web sidebar navigation SHALL mirror the exact categories, routes, badges, and controls defined in the desktop application.

#### Scenario: Navigation categories match desktop taxonomy
- **GIVEN** an authenticated or guest user viewing the web sidebar
- **WHEN** the primary and secondary navigation sections are displayed
- **THEN** the Game section includes Home, Play (`/play`), Create Game (`/create`), Join Game (`/join`), Current Lobby (`/lobby`), History (`/history`), and My Profile (`/profile`).
- **AND** the Account section includes Achievements (`/achievements`), Global Ranking (`/ranking`), Friends (`/friends`), and Saved Replays (`/replays`).

#### Scenario: Web sidebar footer actions
- **GIVEN** an expanded web sidebar
- **WHEN** inspecting the sidebar footer
- **THEN** the footer displays the user avatar, display name, ELO or Guest status, a settings dialog button, and a sign-out button triggering a confirmation modal.

### Requirement: Web Login and Session Management Parity
The web application SHALL provide a tabbed authentication component matching desktop `ViewLogin` with Sign In, Create Account, and Guest tabs, real-time username availability check, password strength indicators, and sign-out confirmation dialogs.

#### Scenario: Live username availability feedback on web registration
- **GIVEN** a user on the Create Account tab in `apps/web`
- **WHEN** they type a username of 3 or more valid characters
- **THEN** a debounced check is sent to Supabase and visual availability feedback (available/taken) is displayed below the input.
