# oauth-social-login Specification

## Purpose
Permite iniciar sesión con proveedores OAuth de terceros (Google y GitHub) en los clientes web, desktop y mobile, con aprovisionamiento automático de perfil, vinculación de identidades y manejo consistente de errores.

## Requirements

### Requirement: Supported OAuth Providers
The system SHALL offer sign-in with Google and GitHub on the login screen of the web, desktop and mobile clients, alongside the existing email/username and guest options.

#### Scenario: Provider buttons are visible
- **GIVEN** an unauthenticated user on the login screen of any client
- **WHEN** the screen renders
- **THEN** "Continuar con Google" and "Continuar con GitHub" actions are displayed together with the existing sign-in options.

### Requirement: OAuth Sign-In Flow
The system SHALL authenticate users through the provider's authorization page using the PKCE flow and SHALL establish a Supabase session upon a successful callback.

#### Scenario: Successful sign-in on web
- **GIVEN** an unauthenticated user on the web client
- **WHEN** the user selects a provider and approves access
- **THEN** the browser returns to the app callback route, the authorization code is exchanged for a session, and the user lands in the authenticated app.

#### Scenario: Successful sign-in on desktop
- **GIVEN** an unauthenticated user on the desktop client
- **WHEN** the user selects a provider
- **THEN** the system browser opens the provider page, and after approval the app receives the callback through its registered deep link, exchanges the code, and shows the authenticated app without requiring a restart.

#### Scenario: Successful sign-in on mobile
- **GIVEN** an unauthenticated user on the mobile client
- **WHEN** the user selects a provider and approves access in the in-app browser session
- **THEN** the app receives the callback through its URL scheme, exchanges the code, and navigates to the authenticated area.

### Requirement: OAuth Failure and Cancellation Handling
The system SHALL leave the user unauthenticated and display a recoverable error when the OAuth flow is cancelled, denied, or fails to exchange the code.

#### Scenario: User cancels at the provider
- **GIVEN** a user who started an OAuth flow
- **WHEN** the user closes the browser or denies access
- **THEN** no session is created, the login screen remains usable, and the provider buttons are re-enabled.

#### Scenario: Invalid or replayed callback
- **GIVEN** a callback URL with an invalid, expired, or already used code
- **WHEN** the client attempts the exchange
- **THEN** the exchange is rejected, no session is stored, and an error message is shown.

### Requirement: OAuth Account Provisioning
The system SHALL create a profile and statistics row for a first-time OAuth user, deriving the username from provider metadata and falling back to a collision-free handle.

#### Scenario: First-time GitHub user
- **GIVEN** a GitHub user with login `octocat` who has never used the app
- **WHEN** the first OAuth sign-in completes
- **THEN** a profile is created with `username = 'octocat'`, a `user_stats` row exists, and the provider avatar is used as the initial avatar.

#### Scenario: Username already taken
- **GIVEN** an existing profile with username `octocat`
- **WHEN** a different user signs in for the first time with a provider handle `octocat`
- **THEN** the profile is created with a unique suffixed username instead of failing the sign-in.

### Requirement: Identity Linking by Verified Email
The system SHALL resolve an OAuth sign-in to the existing account when the provider reports an email already registered and verified, and SHALL NOT create a duplicate account.

#### Scenario: Existing email account signs in with Google
- **GIVEN** an account registered by email `a@example.com`
- **WHEN** the same person signs in with Google reporting verified email `a@example.com`
- **THEN** the session belongs to the existing user id, with its profile, stats and matches intact.

#### Scenario: Unverified provider email
- **GIVEN** a provider that reports an email as unverified
- **WHEN** the sign-in completes
- **THEN** the system does not link it to an existing email account.

### Requirement: Guest Upgrade via Provider
The system SHALL allow an anonymous guest session to link an OAuth identity, preserving the user id and all associated data.

#### Scenario: Guest links Google
- **GIVEN** an anonymous user with recorded matches
- **WHEN** the user links a Google identity from account settings
- **THEN** the user keeps the same `auth.uid()`, the account is no longer anonymous, and prior matches remain accessible.

#### Scenario: Provider already linked to another account
- **GIVEN** a Google identity already linked to another user
- **WHEN** a guest attempts to link it
- **THEN** the link is rejected with an informative error and the guest session is unchanged.

### Requirement: Credential Secrecy
Provider client secrets SHALL NOT be present in client bundles or the repository; they SHALL be supplied only via Supabase configuration or environment variables.

#### Scenario: Repository scan
- **GIVEN** the repository after this change
- **WHEN** it is scanned for provider client secrets
- **THEN** none are found and `config.toml` references them only through `env(...)` substitution.
