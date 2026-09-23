## MODIFIED Requirements

### Requirement: Account Settings Username Modification
The Account section in Settings on desktop and web SHALL display the user's current username and allow editing it with uniqueness validation, keeping the visible display name and username strictly identical.

#### Scenario: Modifying username to an available handle
- **GIVEN** an authenticated user in Account Settings
- **WHEN** the user edits their username to a valid, unused handle and saves
- **THEN** `public.profiles.username` and `public.profiles.display_name` are updated in lockstep in Supabase, and the user store immediately reflects the new handle across all visible name presentations without discrepancy.

#### Scenario: Modifying username to an already taken handle
- **GIVEN** an authenticated user attempting to change their username
- **WHEN** the chosen handle is already registered by another user
- **THEN** the system rejects the modification and displays an informative error message without altering the current profile or display name.

## ADDED Requirements

### Requirement: Strict Username and Display Name Invariant
The database schema, triggers, and client services SHALL enforce that a user's `display_name` is always identical to their `username`. Database trigger logic on `public.profiles` SHALL guarantee that whenever a row is inserted or updated with a new username, `display_name` is synchronously set to match `username`.

#### Scenario: Profile insertion synchronization
- **GIVEN** a new user registering or entering as guest with handle `guest_1234`
- **WHEN** the user profile record is created
- **THEN** both `username` and `display_name` are initialized with the identical handle `guest_1234`.

#### Scenario: Database trigger enforces equality on username change
- **GIVEN** an existing user profile with handle `old_handle`
- **WHEN** `username` is updated to `new_handle`
- **THEN** the database trigger ensures `display_name` is set to `new_handle` automatically.
