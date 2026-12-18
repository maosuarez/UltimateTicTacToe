# Spec Delta

## ADDED Requirements

### Requirement: Page Titles
Each web route SHALL set a browser tab title that names the page in the selected language.

#### Scenario: Navigating between pages
- **GIVEN** the interface in Spanish
- **WHEN** the user opens Ranking and then Settings
- **THEN** the tab title changes to the Spanish name of each page

### Requirement: Not Found Page
An unknown web address SHALL show a page in the application's style with a link to Home, whether or not the visitor is signed in, and SHALL return a 404 status.

#### Scenario: Unknown address without a session
- **GIVEN** a visitor without a session
- **WHEN** they open an address that does not exist
- **THEN** they see the not-found page instead of the login form and the response status is 404

### Requirement: Self-Hosted Fonts
The web application SHALL serve its fonts from its own origin.

#### Scenario: Loading a page
- **GIVEN** a first-time visitor
- **WHEN** any page loads
- **THEN** no font or font stylesheet is requested from a third-party origin
