## Purpose

Defines online multiplayer tournament orchestration, signed model registration, distributed client match execution, and realtime result bus aggregation across multi-device participants.

## ADDED Requirements

### Requirement: Online Tournament Room Lifecycle
The system SHALL allow authenticated users to create and manage online tournament rooms, configure participant caps (2 to 16 models), browse available tournaments in a public lobby, and join tournaments from desktop or web clients.

#### Scenario: Creating an online tournament
- **GIVEN** an authenticated user on the Tournament page
- **WHEN** the user creates a tournament with a title, max participant count, and public visibility
- **THEN** the tournament room is created in Supabase with status `registering` and appears in the available tournaments list.

#### Scenario: Joining an open tournament
- **GIVEN** an open tournament with available participant slots
- **WHEN** a user selects one of their registered models to enter
- **THEN** their participation is registered and other connected clients receive real-time roster updates.

### Requirement: Unique Signed Model Registration
Every model entered into an online tournament SHALL be assigned a tournament-scoped unique identifier and MUST be signed with the entrant's authenticated account (`signed_by` metadata, `model_hash`, and matching `user_id`). Each participant account SHALL be restricted to registering at most one model per tournament ("1 agent per person").

#### Scenario: Registering a model into a tournament
- **GIVEN** a user joining a tournament with a valid signed custom model
- **WHEN** registration is submitted
- **THEN** the server validates that the model hash exists in the model registry, belongs to the caller, and that the caller has not already registered an agent in this tournament before confirming the entry.

#### Scenario: Rejecting duplicate agent registration for same account
- **GIVEN** a user who already has a registered model in an active tournament
- **WHEN** they attempt to register a second model into the same tournament
- **THEN** the registration is rejected with a `DUPLICATE_PARTICIPANT` error and the second model is not admitted.

#### Scenario: Rejecting forged or unregistered model
- **GIVEN** a user attempts to enter a model hash that is not registered or was registered by a different account
- **WHEN** registration is processed
- **THEN** the system rejects the registration with an authorization error and does not add the model to the roster.

### Requirement: Distributed Round-Robin Match Execution and Result Bus
When an online tournament starts, match evaluations SHALL be distributed across participant devices such that each node evaluates pairings involving their own model against opponent models, broadcasting match results through a shared realtime bus. All game board rules, AST interpretations, and move evaluations SHALL execute strictly on local client devices; the cloud backend acts purely as a real-time message bus and state recorder, and SHALL NOT compute or simulate game moves.

#### Scenario: Client computes own model pairings locally
- **GIVEN** an active online tournament in progress
- **WHEN** a participant's client receives opponent model IRs for assigned matches
- **THEN** the local client executes matches involving its agent entirely on the local device without invoking cloud-side game simulation, and streams move progress and final outcome to the Supabase Realtime channel.

#### Scenario: Central result bus aggregation
- **GIVEN** tournament matches completing across distributed devices
- **WHEN** match results are received by the realtime result bus
- **THEN** results are recorded, points and tie-breakers are recalculated in the live standings, and the winner is declared once all scheduled matches conclude.

### Requirement: Local Offline Tournament Fallback
The tournament system SHALL retain a local tournament mode allowing players to test multiple local models on a single device without network connectivity.

#### Scenario: Running local test tournament
- **GIVEN** a user selecting local test mode
- **WHEN** 2 to 20 local models are selected and started
- **THEN** the tournament runs completely offline using the native engine without querying or posting to the cloud backend.
