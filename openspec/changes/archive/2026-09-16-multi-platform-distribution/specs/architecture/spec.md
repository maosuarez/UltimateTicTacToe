## MODIFIED Requirements

### Requirement: Strict Unidirectional Data Flow
All runtime data and user interactions SHALL flow strictly in one direction:
$$\text{UI Component} \longrightarrow \text{Custom Hook} \longrightarrow \text{Zustand Store} \longrightarrow \text{Service Layer} \longrightarrow \text{Environment Abstraction (IPC / Web / Mobile)} \longrightarrow \text{Native / Browser / Cloud / Mobile Runtime}$$

#### Scenario: User performs an action
- **GIVEN** a user click on a cell
- **WHEN** the event is triggered
- **THEN** the component invokes a hook callback, the hook calls a store action, the store executes business logic via a service, and persistence is dispatched via an environment abstraction adapter (Tauri IPC, Web/browser, or React Native bridge) to the appropriate backend/cloud.
- **AND** the component NEVER invokes services, IPC commands, or cloud endpoints directly.

#### Scenario: Same action across three targets
- **GIVEN** the desktop, web, and mobile apps all implement the same store action
- **WHEN** the action executes on each target
- **THEN** the hook and store layers run identical code from shared packages, and only the environment abstraction adapter differs per target.

## ADDED Requirements

### Requirement: Shared Package Boundaries
Pure game logic and shared domain types SHALL live in workspace packages (`packages/game-core`, `packages/types`) rather than being duplicated inside `apps/desktop`, `apps/web`, or `apps/mobile`. These packages SHALL NOT depend on `src-tauri`, any Tauri plugin, or any app-specific UI framework.

#### Scenario: Adding a new game rule
- **GIVEN** a new game rule needs to be added
- **WHEN** the rule is implemented
- **THEN** it is added once in `packages/game-core` and becomes available to `apps/desktop`, `apps/web`, and `apps/mobile` without per-app changes to the rule logic itself.

#### Scenario: Package dependency check
- **GIVEN** `packages/game-core` or `packages/types`
- **WHEN** its dependency graph is inspected
- **THEN** it contains no import of `@tauri-apps/*`, `src-tauri`, or any single app's UI components.
