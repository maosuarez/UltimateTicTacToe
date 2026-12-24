## ADDED Requirements

### Requirement: Mobile Account Screen
For a signed-in player, the mobile Account screen SHALL show the same player card as Profile, the five latest matches of History with a way to see them all, and Sign out. Its content SHALL come in without motion when the system asks for reduced motion.

#### Scenario: Same matches as History
- **GIVEN** a signed-in player with matches in the cloud and on the phone
- **WHEN** they open Account
- **THEN** the five latest are listed as in History, each once, and "See all" opens History

#### Scenario: Matches still loading
- **GIVEN** the cloud has not answered yet
- **WHEN** the player opens Account
- **THEN** placeholders keep the place of the matches, which then appear together

#### Scenario: Reduced motion
- **GIVEN** the system asks for reduced motion
- **WHEN** Account opens
- **THEN** its content is shown in place, without moving
