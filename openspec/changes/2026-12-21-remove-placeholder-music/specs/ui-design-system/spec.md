## MODIFIED Requirements

### Requirement: Procedural Web Audio Synthesis
Sound effects (piece placement, sub-board captures, victory fanfare, match alerts) SHALL be generated procedurally via the Web Audio API without requiring external audio asset files. No background music SHALL be synthesized.

#### Scenario: Audio Volume Control
- **GIVEN** user changes volume in settings
- **WHEN** sliders for master or SFX are adjusted
- **THEN** audio gain nodes update instantly via `audioService`.
