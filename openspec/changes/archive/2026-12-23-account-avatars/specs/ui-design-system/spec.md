## MODIFIED Requirements

### Requirement: Player and Bot Avatar System
Desktop, web and mobile SHALL draw the same avatar for an account in every view that shows a player (matches, results, lobby, chat, friends, ranking, history, profile and navigation). The avatar SHALL be, in this order: the figure the account chose, the photo of its Google or GitHub sign-in, or a starting figure derived only from the account id. The shared catalog SHALL offer 24 player figures and SHALL keep drawing retired figures for the accounts that chose one. Bots SHALL have their own illustrations. A player without an account SHALL be shown with sanitized initials.

#### Scenario: Same avatar in every app
- **GIVEN** an account that chose a figure in one app
- **WHEN** the account, a friend or a rival opens a view with that player in any app
- **THEN** that figure is shown.

#### Scenario: Account that never chose an avatar
- **GIVEN** an account without a saved avatar
- **WHEN** it is shown on any device or app
- **THEN** it has one of the 24 figures, always the same one.

#### Scenario: Selecting an avatar preset in Profile
- **GIVEN** a signed-in user on their Profile in desktop, web or mobile
- **WHEN** the user selects a figure from the catalog
- **THEN** it is saved in the account
- **AND** the views of that app show it from then on.

#### Scenario: Pictures from other addresses
- **GIVEN** a saved avatar that is an address outside the Google and GitHub photo servers
- **WHEN** the avatar renders
- **THEN** the address is not requested and the starting figure of the account is shown
- **AND** the picker offers no way to enter an address.

#### Scenario: Displaying bot avatar for Strategist
- **GIVEN** an active match against AI bot `Strategist (Hard)`
- **WHEN** the player card or match avatar renders
- **THEN** the avatar displays a dedicated robot/AI illustration instead of raw text initials `"S("`.

#### Scenario: Displaying bot avatars across difficulty tiers
- **GIVEN** an AI game with any difficulty tier (`easy`, `med`, `hard`, or custom agent)
- **WHEN** the opponent avatar renders in game or result
- **THEN** the avatar displays the corresponding bot illustration, never raw initials.

#### Scenario: Sanitized initials fallback for names with punctuation
- **GIVEN** a player without an account whose name contains punctuation (e.g. `Alex [PRO]`)
- **WHEN** the initials render on web or desktop
- **THEN** they contain only letters or digits (e.g. `AP`).

#### Scenario: Graceful fallback on broken avatar image
- **GIVEN** an account whose photo cannot be loaded
- **WHEN** the image fails in a list or in the profile
- **THEN** the starting figure of the account is shown, with no broken image icon.
