## ADDED Requirements

### Requirement: Android Release Builds
The project SHALL build a signed Android App Bundle in CI for each version tag, with a version code higher than the previous production build. The build SHALL fail when the backend settings are missing from the app. Uploading to Google Play SHALL happen only on a manual request, as a draft in the internal testing track.

#### Scenario: Version tag
- **WHEN** a `vX.Y.Z` tag is pushed
- **THEN** CI produces a signed `.aab` as an artifact and uploads nothing to Google Play

#### Scenario: Missing backend settings
- **WHEN** the Supabase or web app address is not configured
- **THEN** the build fails instead of producing an app without accounts or online play

### Requirement: Minimal Android Permissions
The Android app SHALL NOT request permission to draw over other apps or to read or write shared storage.

#### Scenario: Release manifest
- **WHEN** a release build is made
- **THEN** its manifest contains none of those permissions
