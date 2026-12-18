# Spec Delta

## MODIFIED Requirements

### Requirement: Pluggable Transport Abstraction
Multiplayer networking SHALL adhere to the `IGameTransport` interface, allowing interchangeable implementations (`LocalTransport` for local play, `WebSocketTransport` for online play). Online play SHALL use an MQTT broker over secure WebSocket as the relay, with one topic per room shared by desktop, web and mobile.

#### Scenario: Connecting to a match room
- **GIVEN** a room code
- **WHEN** `transport.connect(roomId)` is invoked
- **THEN** an MQTT-over-WebSocket connection to the relay broker is established and subscribed to the room's topic, emitting lifecycle events (`game_start`, `move`, `chat`, `game_end`).
