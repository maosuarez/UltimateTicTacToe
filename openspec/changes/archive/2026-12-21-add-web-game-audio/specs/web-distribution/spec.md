# Spec Delta

## ADDED Requirements

### Requirement: Web Audio Feedback
The web application SHALL play sounds for moves, sub-board captures, match results and match start, plus optional ambient music, according to the volume and mute settings. Audio SHALL start only after a user interaction, and the game SHALL work normally when audio is unavailable.

#### Scenario: Move sound
- **GIVEN** audio is not muted and the user has interacted with the page
- **WHEN** a move is played
- **THEN** one move sound plays at the configured level

#### Scenario: Mute all
- **GIVEN** music is playing
- **WHEN** the user enables Mute all
- **THEN** all sound stops immediately and the saved levels are kept

#### Scenario: Restored match
- **GIVEN** an unfinished match is restored after a reload
- **WHEN** its earlier moves are loaded
- **THEN** no sounds play for those moves

#### Scenario: Audio unavailable
- **GIVEN** a browser that blocks or lacks audio support
- **WHEN** a match is played
- **THEN** the match works without errors
