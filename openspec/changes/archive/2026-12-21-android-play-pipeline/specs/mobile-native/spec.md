## ADDED Requirements

### Requirement: Android Release Builds
The project SHALL build a signed Android App Bundle in CI for each version tag, with a version code higher than the previous production build. The build SHALL fail when the backend settings are missing from the app. A version tag, or a manual request, SHALL upload the bundle to Google Play as a draft in the internal testing track, never to production.

#### Scenario: Version tag
- **GIVEN** a project with its signing key and backend settings
- **WHEN** a `vX.Y.Z` tag is pushed
- **THEN** CI produces a signed `.aab` as an artifact and uploads it as an internal testing draft

#### Scenario: Google Play not configured
- **GIVEN** no Google service account key
- **WHEN** a tag is pushed
- **THEN** CI still produces the `.aab` and warns that it was not uploaded

#### Scenario: Missing backend settings
- **GIVEN** no Supabase or web app address
- **WHEN** the build runs
- **THEN** the build fails instead of producing an app without accounts or online play

### Requirement: Minimal Android Permissions
The Android app SHALL NOT request permission to draw over other apps or to read or write shared storage.

#### Scenario: Release manifest
- **GIVEN** the Android app
- **WHEN** a release build is made
- **THEN** its manifest contains none of those permissions
