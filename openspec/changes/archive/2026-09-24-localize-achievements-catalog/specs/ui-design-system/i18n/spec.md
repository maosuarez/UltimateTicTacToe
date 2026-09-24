## ADDED Requirements

### Requirement: Achievement Catalog Localization
The system SHALL localize all achievement catalog items (names and descriptions) and achievement view status strings through centralized i18n dictionaries. When rendering the achievements screen, the view SHALL resolve each achievement's name and description dynamically using the current active language dictionary (`achievements.items.<id>.name` and `achievements.items.<id>.description`), falling back to remote record values if a key is absent. All achievements interface chrome (headers, progress metrics, status tags, and relative timestamps) SHALL be localized.

#### Scenario: Viewing achievements in English
- **GIVEN** a user viewing the achievements screen with application language set to English
- **WHEN** the achievement catalog renders
- **THEN** all achievement cards display English names (e.g. "First Blood", "Speedster") and English descriptions (e.g. "Win your first match", "Win in fewer than 30 moves").
- **AND** the header, progress labels, and unlock chips display English text.

#### Scenario: Switching language to Spanish
- **GIVEN** a user changes application language preference to Spanish
- **WHEN** the achievements screen renders
- **THEN** all achievement cards display Spanish names (e.g. "Primera sangre", "Velocista") and Spanish descriptions (e.g. "Gana tu primera partida", "Gana en menos de 30 movimientos").
- **AND** interface chrome displays Spanish labels ("Progreso total", "Desbloqueado", etc.).
