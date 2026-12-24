## MODIFIED Requirements

### Requirement: Match Record Insertion Authorization
The `public.matches` table SHALL enforce Row Level Security requiring that any row inserted by an authenticated user names that user as a player and names no other account, prohibiting authenticated users from forging match results of other players. Client inserts of online matches between two registered players SHALL also be rejected; such matches are archived exclusively by the server-side match completion routine.

#### Scenario: Authorized participant inserts match record
- **GIVEN** an authenticated user with user ID `u1`
- **WHEN** user `u1` inserts a match row with `player_x_id = 'u1'` and no other account
- **THEN** the database RLS policy accepts the insert.

#### Scenario: Non-participant attempts to insert match record
- **GIVEN** an authenticated user with user ID `u1`
- **WHEN** user `u1` attempts to insert a match row where `player_x_id = 'u2'` and `player_o_id = 'u3'`
- **THEN** the database RLS policy rejects the insert with an authorization violation.

#### Scenario: Client attempts to insert a two-account online match
- **GIVEN** authenticated users `u1` and `u2`
- **WHEN** user `u1` inserts a row with `mode = 'online'`, `player_x_id = 'u1'` and `player_o_id = 'u2'`
- **THEN** the database RLS policy rejects the insert, so no client-inserted row can change either player's rating.

#### Scenario: Another account named as the rival
- **GIVEN** authenticated users `u1` and `u2`
- **WHEN** user `u1` inserts a row of any mode with `player_x_id = 'u1'` and `player_o_id = 'u2'`
- **THEN** the database RLS policy rejects the insert, so nobody can change the statistics or rating of somebody else.

## ADDED Requirements

### Requirement: Least Privilege for Client Roles
Client roles SHALL be able to write only the tables and columns the apps write. The rating SHALL NOT be writable by any client, and the role without a session SHALL only read.

#### Scenario: Own rating
- **GIVEN** a signed-in user
- **WHEN** they update the `rating` of their own profile through the API
- **THEN** the database denies it

### Requirement: Room Ownership
A room SHALL be created, changed and deleted only by its host. Its host name and rating SHALL come from the host's profile, and private rooms SHALL be visible only to their host.

#### Scenario: Room of somebody else
- **GIVEN** a public room
- **WHEN** another user updates or deletes it
- **THEN** no row changes

### Requirement: Profile Rules in the Database
Usernames SHALL be 3 to 20 letters, digits or underscores starting with a letter, and unique regardless of case. Biographies SHALL have at most 500 characters. These rules SHALL hold for writes that skip the apps.

#### Scenario: Same name in capitals
- **GIVEN** the user `ana`
- **WHEN** somebody changes their name to `ANA`
- **THEN** the database rejects it as taken
