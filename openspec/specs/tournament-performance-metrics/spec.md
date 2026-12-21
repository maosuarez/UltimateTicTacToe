# Tournament Performance Metrics Specification

## Purpose
Measure and chart how devices and AI engines perform during local and online tournaments, so organizers can compare machines and agents and spot overloaded devices.

## Requirements

### Requirement: Device Metrics Sampling
While a tournament is running on a desktop device, the application SHALL sample that device's total CPU usage (percent) and memory usage (used and total bytes) at a fixed interval of 2 seconds, and SHALL keep at least the last 10 minutes of samples in memory. Sampling SHALL stop when the tournament ends or its view is closed. Sampling SHALL NOT be available in the web build.

#### Scenario: Sampling during a run
- **GIVEN** a local tournament running for 30 seconds on a desktop device
- **WHEN** the user opens "View info"
- **THEN** about 15 CPU and memory samples are charted for this device.

#### Scenario: Web build
- **GIVEN** the application running in a browser
- **WHEN** the user opens "View info"
- **THEN** device charts show that device metrics are only available in the desktop application.

### Requirement: Engine Metrics
For every game played on the device, the application SHALL record the time taken by each move and the game duration, attributed to the agent that moved, and SHALL derive per agent the average and maximum time per move, average game duration, and the device's games per minute. Move times SHALL be taken from the per-match move timings delivered when a match ends, not from individual `tournament-move` events, which may be coalesced.

#### Scenario: Per-agent engine metrics
- **GIVEN** a finished local tournament between agents A and B
- **WHEN** the user opens "View info"
- **THEN** the panel shows for A and for B the average and maximum time per move and the average game duration, and the overall games per minute.

#### Scenario: Metrics are complete despite coalesced frames
- **GIVEN** a match in which some boards were never emitted as `tournament-move` events
- **WHEN** the match ends
- **THEN** every move's time is included in the agent metrics

### Requirement: Per-Participant Metrics Publication
During an online tournament, every participating device SHALL publish its device and engine metric samples on the tournament's realtime channel at most once every 2 seconds, tagged with its participant, and every viewer of the tournament SHALL chart the samples of every device that published them. Samples SHALL NOT be persisted by the backend.

#### Scenario: Host sees every device
- **GIVEN** an online tournament where the host and user 2 are both playing their games
- **WHEN** the host opens "View info"
- **THEN** CPU and RAM charts are shown separately for the host's device and user 2's device, updating as new samples arrive.
