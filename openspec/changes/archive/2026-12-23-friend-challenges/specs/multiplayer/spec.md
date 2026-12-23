## ADDED Requirements
### Requirement: Match From a Friend Challenge
The mobile, web and desktop apps SHALL let a player challenge an online friend to 3, 5 or 10 minutes per side without increment. The match SHALL be rated, played in a private room, and start by itself when the friend joins. The app SHALL send the challenge only once its room is connected, show that it waits and until when, and let the player cancel. An incoming challenge SHALL be shown on any screen while the app is open, except during a match or inside another room.

#### Scenario: Friend accepts
- **GIVEN** a player waiting for a friend they challenged
- **WHEN** the friend accepts, from any of the three apps
- **THEN** both enter the match without a lobby or a code

#### Scenario: Friend declines
- **WHEN** the friend chooses "Not now"
- **THEN** the player is told at once and can go back to their friends

#### Scenario: No answer
- **WHEN** 60 seconds pass without an answer
- **THEN** the card disappears for the friend and the player is told there was no answer

#### Scenario: Two devices
- **GIVEN** a friend with the app open in two devices
- **WHEN** they answer in one
- **THEN** the card disappears from the other

#### Scenario: During a match
- **GIVEN** a player in the middle of a match
- **WHEN** a friend challenges them
- **THEN** the match is not interrupted
