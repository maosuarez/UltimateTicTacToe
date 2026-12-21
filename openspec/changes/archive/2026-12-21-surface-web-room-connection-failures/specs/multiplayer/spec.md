# Spec Delta

## ADDED Requirements

### Requirement: Truthful Room Connection Status
The web lobby SHALL show the actual state of the room connection: connecting, online, reconnecting or failed. It SHALL show the online state only while the transport is connected, and SHALL disable ready, start and chat actions otherwise.

#### Scenario: Connection fails
- **GIVEN** a player creates a room and the transport cannot connect
- **WHEN** the attempt fails
- **THEN** the lobby shows a failed state with the reason, a retry action and a leave action, and does not show the online state

#### Scenario: Retry succeeds
- **GIVEN** a lobby in the failed state
- **WHEN** the player retries and the transport connects
- **THEN** the lobby becomes online with the same room code and without duplicated players

#### Scenario: Connection drops while waiting
- **GIVEN** an online lobby
- **WHEN** the transport disconnects
- **THEN** the lobby shows the reconnecting state until the connection returns

### Requirement: Unanswered Join Attempt
A client that joins a room SHALL receive a reply from the host within 10 seconds; otherwise it SHALL tell the player that the room was not found or the host is away, and SHALL offer to retry or to go back.

#### Scenario: Unknown room code
- **GIVEN** no host is present in the room the player entered
- **WHEN** 10 seconds pass without a reply
- **THEN** the player sees the not-found message with retry and back actions

#### Scenario: Host answers late
- **GIVEN** the not-found message is displayed
- **WHEN** the player retries and the host replies
- **THEN** the player enters the lobby normally
