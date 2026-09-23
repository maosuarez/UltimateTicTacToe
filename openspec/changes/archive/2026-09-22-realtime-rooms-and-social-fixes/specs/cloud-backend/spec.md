## ADDED Requirements

### Requirement: Realtime Replication for Rooms and Social Graph
The PostgreSQL database SHALL publish change events for `public.rooms` and `public.friendships` in the `supabase_realtime` publication with `REPLICA IDENTITY FULL`, ensuring instant event delivery to connected clients over websockets.

#### Scenario: Realtime room creation
- **GIVEN** a client viewing the Join Game screen with an active waiting rooms subscription
- **WHEN** another player creates a public room
- **THEN** an INSERT event is broadcast via Supabase Realtime and the room appears in the client's list without manual refresh.

#### Scenario: Realtime room closure or deletion
- **GIVEN** a waiting room listed on the Join Game screen
- **WHEN** the host leaves or a second player joins changing the status from 'waiting'
- **THEN** an UPDATE or DELETE event is broadcast and the room is removed from the waiting list in realtime.

#### Scenario: Realtime friend request delivery
- **GIVEN** an authenticated user on the Friends screen
- **WHEN** another user sends them a friend request
- **THEN** the incoming request is received via realtime subscription and added to the pending requests list without page reload.

### Requirement: Case-Insensitive Friend Resolution
The friend request service SHALL resolve recipient usernames in a case-insensitive manner with whitespace trimming (`ilike`).

#### Scenario: Sending request with mixed-case username
- **GIVEN** a recipient user registered with username `maosuarez`
- **WHEN** another user sends a friend request to `MaoSuarez`
- **THEN** the system resolves the recipient profile and creates the pending friendship record successfully.
