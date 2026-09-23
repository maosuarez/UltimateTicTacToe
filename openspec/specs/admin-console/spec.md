# Admin Console Specification

## Purpose

Gives the application owner a server-protected admin role and an in-app console to see downloads, users and usage, and to import AI Builder models from JSON.

## Requirements

### Requirement: Server-Side Admin Role
The system SHALL store the set of admin users on the server. The set SHALL only change through database migrations or direct SQL by the project owner; no client call SHALL be able to add or remove an admin. The initial admin SHALL be the account with username `maosuarez`. Every piece of admin-only data SHALL be readable only when the server confirms that the caller is an admin; hiding UI on the client is not a security boundary.

#### Scenario: Admin status check
- **GIVEN** an authenticated user
- **WHEN** the client asks the server whether the current user is an admin
- **THEN** the server answers true only if the caller's user id is in the admin set, and false for every other user, including guests

#### Scenario: Non-admin calls an admin endpoint directly
- **GIVEN** an authenticated user who is not an admin
- **WHEN** they call any admin data endpoint (metrics, downloads, user list) directly
- **THEN** the call fails with the error code `NOT_ADMIN` and returns no data

#### Scenario: Client cannot grant admin
- **GIVEN** any authenticated or anonymous caller
- **WHEN** they try to insert, update or delete admin records through the API
- **THEN** the operation is rejected and the admin set is unchanged

### Requirement: Web Download Event Recording
The system SHALL record one anonymous download event each time a visitor clicks a desktop download link in the web application. An event SHALL contain the platform, the asset file name, the release tag and the time. It SHALL NOT contain the user's identity, IP address or any other personal data. Any visitor, signed in or not, SHALL be able to record an event; only admins SHALL be able to read events. Recording SHALL never block or delay the download.

#### Scenario: Visitor clicks download
- **GIVEN** a visitor on the web Home page with the desktop banner showing a Windows download
- **WHEN** they click the download button
- **THEN** the download starts immediately and one event with platform `windows`, the asset name and the release tag is stored

#### Scenario: Recording fails
- **GIVEN** the event service is unreachable
- **WHEN** a visitor clicks a download link
- **THEN** the download still starts and no error is shown to the visitor

#### Scenario: Reading events without admin
- **GIVEN** a non-admin caller
- **WHEN** they query download events
- **THEN** no rows are returned

### Requirement: Admin Section in Settings
The desktop Settings page SHALL show an "Admin" section only when the server confirms that the signed-in user is an admin. The section SHALL contain four panels: Downloads, Import models, Users and Usage metrics. Every label SHALL be localized in English and Spanish. While the admin check is pending or fails, the section SHALL NOT be shown.

#### Scenario: Admin opens Settings
- **GIVEN** the user `maosuarez` is signed in on the desktop app
- **WHEN** they open Settings
- **THEN** an "Admin" entry is listed and opens the four panels

#### Scenario: Regular user opens Settings
- **GIVEN** a signed-in user who is not an admin, or a guest
- **WHEN** they open Settings
- **THEN** no "Admin" entry is listed

### Requirement: Download Metrics Panel
The Downloads panel SHALL show the total number of recorded web download clicks, the number in the last 30 days, and both broken down by platform. It SHALL also show, for each GitHub release of the desktop app, the download count of each asset as reported by GitHub, and the total across releases. If GitHub cannot be reached, the panel SHALL still show the recorded web clicks and a notice that GitHub counts are unavailable.

#### Scenario: Viewing downloads
- **GIVEN** 12 recorded web clicks (8 Windows, 3 macOS, 1 Linux, 5 of them in the last 30 days) and a GitHub release whose assets were downloaded 40 times
- **WHEN** the admin opens the Downloads panel
- **THEN** it shows 12 total clicks, 5 in the last 30 days, the platform breakdown, and 40 GitHub downloads for that release

#### Scenario: GitHub counts requested by a non-admin
- **GIVEN** a caller without an admin session
- **WHEN** they request the GitHub release download counts
- **THEN** the request is rejected (`NOT_ADMIN`, or unauthenticated without a session) and no counts are returned

#### Scenario: GitHub unavailable
- **GIVEN** the GitHub API returns an error
- **WHEN** the admin opens the Downloads panel
- **THEN** the web click numbers are shown and the GitHub section says the counts are unavailable

### Requirement: Model Import from JSON
The Import models panel SHALL accept an AI Builder model as JSON, either pasted as text or chosen from a `.json` file of at most 64 KiB. The JSON SHALL be checked with the same rules the AI Builder applies before it is loaded: it must be a model in a supported IR version, contain only node kinds of the current catalog, and compile without errors. A valid model SHALL replace the AI Builder canvas (after confirmation when the canvas has blocks) and open the AI Builder, where it can be saved and registered through the normal save flow; it SHALL NOT be registered automatically. An invalid model SHALL be rejected with the first error explained in plain language and SHALL leave the canvas unchanged.

#### Scenario: Importing a valid model
- **GIVEN** the admin pastes the JSON of a valid glass-box model
- **WHEN** they choose Import
- **THEN** the AI Builder opens with that model on the canvas, and compiling it yields the same IR as the imported JSON

#### Scenario: Importing a removed block
- **GIVEN** a JSON model that contains a `minimax` node
- **WHEN** the admin chooses Import
- **THEN** the import is rejected with a message that the block was removed, naming the node, and the canvas is unchanged

#### Scenario: Importing malformed JSON
- **GIVEN** text that is not valid JSON, or a file larger than 64 KiB
- **WHEN** the admin chooses Import
- **THEN** the import is rejected with a clear message and the canvas is unchanged

### Requirement: User List Panel
The Users panel SHALL list registered users, 50 per page, newest first, with username, display name, account creation date, rating, number of matches played and number of registered AI models. It SHALL support a case-insensitive search by username prefix. Guest (anonymous) accounts SHALL be excluded unless the admin turns on "Include guests". The panel SHALL NOT show email addresses or authentication data.

#### Scenario: Searching users
- **GIVEN** users `maosuarez`, `Mario` and `ana`
- **WHEN** the admin searches for `ma`
- **THEN** `maosuarez` and `Mario` are listed and `ana` is not

#### Scenario: Paging
- **GIVEN** 120 registered users
- **WHEN** the admin opens the Users panel
- **THEN** 50 users are shown with controls to reach the remaining 70

### Requirement: Usage Metrics Panel
The Usage metrics panel SHALL show, as totals and as counts for the last 30 days: registered users (excluding guests), guest users, finished matches, registered AI models, and tournaments (local results uploaded and online tournaments). Every number SHALL be computed by the server at request time.

#### Scenario: Viewing usage
- **GIVEN** the database holds 10 registered users, 4 guests, 200 finished matches, 7 registered models and 3 tournaments
- **WHEN** the admin opens the Usage metrics panel
- **THEN** it shows exactly those totals, and the last-30-days counts match the same queries filtered by date
