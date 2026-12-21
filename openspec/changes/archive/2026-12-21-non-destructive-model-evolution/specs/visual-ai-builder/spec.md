# Spec Delta

## REMOVED Requirements

### Requirement: Purge of Black-Box Models
**Reason:** Deleting user models (and cascading tournament history) on schema evolution is no longer acceptable.
**Migration:** Models using removed kinds are retired instead (see "Non-Destructive Model Evolution"); the server still refuses to register them with `UNSUPPORTED_BLOCK`.

## ADDED Requirements

### Requirement: Non-Destructive Model Evolution
Changes to the IR schema or block catalog SHALL NOT delete user models, locally or on the server, nor the tournament records that reference them. Each IR version change SHALL provide a deterministic migration from every supported older version, verified against shared test vectors in Rust and TypeScript. A model that cannot be migrated SHALL be marked retired with a reason: it remains listed and exportable, but cannot be played or registered. The server SHALL refuse to register a model containing a removed block kind with the code `UNSUPPORTED_BLOCK`.

#### Scenario: Model with a removed block
- **GIVEN** the local library holds a model that uses `minimax`
- **WHEN** the app loads the library
- **THEN** the model is listed as retired with the reason "uses removed block minimax", can be exported, and cannot start a game

#### Scenario: Automatic migration
- **GIVEN** a valid version-2 IR with no removed blocks
- **WHEN** it is loaded by an app whose current IR version is 3
- **THEN** it is migrated to version 3 and behaves identically to the original on the shared test vectors

#### Scenario: Tournament history preserved
- **GIVEN** a registered model that appears in past tournament standings
- **WHEN** the model is retired
- **THEN** the past standings and participants still reference it and remain visible

#### Scenario: Server refuses a removed kind
- **GIVEN** an authenticated user
- **WHEN** they call model registration with an IR that contains `win_or_block`
- **THEN** registration fails with the code `UNSUPPORTED_BLOCK` and no row is created
