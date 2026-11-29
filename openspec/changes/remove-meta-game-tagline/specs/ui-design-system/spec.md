# Spec Delta

## ADDED Requirements

### Requirement: Canonical Authentication Brand Header Copy
Every screen that renders the brand header (logo tile with the title "Ultimate" and a caption beneath it) on desktop, web and mobile SHALL display the caption exactly as "Tic Tac Toe", with no suffix, tagline or subtitle appended (in particular, never "— the meta-game"). The caption is a brand name and SHALL NOT be translated.

#### Scenario: Desktop login brand header
- **GIVEN** an unauthenticated desktop session
- **WHEN** the login screen is rendered
- **THEN** the brand header shows "Ultimate" with the caption "Tic Tac Toe" and no additional tagline.

#### Scenario: Web authentication screens brand header
- **GIVEN** a web session
- **WHEN** the login, account, email-confirmed or reset-password screen is rendered
- **THEN** the brand header caption reads exactly "Tic Tac Toe" and the text "the meta-game" does not appear.

#### Scenario: Mobile login brand header
- **GIVEN** an unauthenticated mobile session
- **WHEN** the login screen is rendered
- **THEN** the brand header caption reads exactly "Tic Tac Toe", matching desktop and web.

#### Scenario: Caption is locale-independent
- **GIVEN** the user has selected a non-English interface language
- **WHEN** any authentication screen with the brand header is rendered
- **THEN** the caption still reads "Tic Tac Toe".
