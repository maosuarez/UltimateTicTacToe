# Spec Delta

## MODIFIED Requirements

### Requirement: Username Metadata Extraction and Registration Validation
The user registration process SHALL validate that the chosen username is unique before submission and the database trigger on `auth.users` SHALL populate `public.profiles.username` and `display_name` using `raw_user_meta_data->>'username'` if provided, then OAuth provider metadata (`user_name`, `preferred_username`, `name`) when present, falling back to the email prefix only if metadata is empty. For OAuth users the trigger SHALL also populate `public.profiles.avatar_url` from the provider `avatar_url` when present, and a collision on `profiles.username` SHALL be resolved with a suffix instead of failing the registration.

#### Scenario: Registration with custom username
- **GIVEN** a user registering with email `maosuarezbarrer@gmail.com` and username `maosuarez`
- **WHEN** registration completes and the `handle_new_user` trigger executes
- **THEN** the profile is created with `username = 'maosuarez'` and `display_name = 'maosuarez'`.

#### Scenario: Duplicate username rejection during registration
- **GIVEN** an existing registered profile with username `maosuarez`
- **WHEN** a new user attempts to sign up with username `maosuarez`
- **THEN** the registration form warns that the username is unavailable and prevents submission.

#### Scenario: OAuth registration uses provider metadata
- **GIVEN** a first-time GitHub sign-in whose metadata has `user_name = 'octocat'` and an `avatar_url`
- **WHEN** the `handle_new_user` trigger executes
- **THEN** the profile is created with `username = 'octocat'`, `display_name = 'octocat'`, and `avatar_url` set to the provider avatar.

#### Scenario: OAuth handle collides with an existing username
- **GIVEN** an existing profile with username `octocat`
- **WHEN** a new OAuth user with provider handle `octocat` is created
- **THEN** the trigger inserts the profile with a suffixed unique username and the sign-in succeeds.
