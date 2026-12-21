# Spec Delta

## ADDED Requirements

### Requirement: Phone Navigation
Below 768px the web application SHALL replace the fixed sidebar with a compact bar and an on-demand drawer. The drawer SHALL contain every navigation item available on wide screens, plus settings and sign-out.

#### Scenario: Opening the drawer on a phone
- **GIVEN** a signed-in user at 390px wide
- **WHEN** they open the navigation drawer
- **THEN** all navigation items, settings and sign-out are available

#### Scenario: Content width on a phone
- **GIVEN** a viewport 390px wide
- **WHEN** any page is shown with the drawer closed
- **THEN** the page content uses the full width

### Requirement: Collapsed Sidebar Actions
When the sidebar is collapsed, settings and sign-out SHALL remain available.

#### Scenario: Collapsed on a wide screen
- **GIVEN** a wide screen with the sidebar collapsed
- **WHEN** the user looks for settings or sign-out
- **THEN** both actions can be used without expanding the sidebar

### Requirement: No Sideways Scrolling
Every web page SHALL be usable without sideways page scrolling at viewport widths from 360px up.

#### Scenario: Narrow viewport
- **GIVEN** a viewport 360px wide
- **WHEN** the user opens any route
- **THEN** all content and actions can be reached by vertical scrolling

#### Scenario: Medium viewport
- **GIVEN** a viewport 768px wide
- **WHEN** the user opens Friends or Settings
- **THEN** no control or text covers another

## MODIFIED Requirements

### Requirement: Web Sidebar Navigation and Action Parity with Desktop
The web sidebar navigation SHALL mirror the categories, routes, badges, and controls defined in the desktop application, and SHALL also give direct access to History and My Profile in the Account section.

#### Scenario: Navigation categories match desktop taxonomy
- **GIVEN** an authenticated or guest user viewing the web sidebar
- **WHEN** the primary and secondary navigation sections are displayed
- **THEN** the Game section includes Home, Play (`/play`), Create Game (`/create`), Join Game (`/join`), and Current Lobby (`/lobby`), limited to the items valid for the current game state.
- **AND** the Account section includes My Profile (`/profile`), History (`/history`), Achievements (`/achievements`), Global Ranking (`/ranking`), Friends (`/friends`), and Saved Replays (`/replays`).

#### Scenario: Web sidebar footer actions
- **GIVEN** an expanded web sidebar
- **WHEN** inspecting the sidebar footer
- **THEN** the footer displays the user avatar, display name, ELO or Guest status, a settings dialog button, and a sign-out button triggering a confirmation modal.
