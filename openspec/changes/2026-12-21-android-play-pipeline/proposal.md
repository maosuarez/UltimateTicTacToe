## Why
The mobile app had no build outside development, so there was nothing to test on a phone or upload to Google Play.

## What Changes
- A GitHub Actions workflow builds a signed APK (testing) or AAB (Google Play); a version tag uploads the AAB as an internal testing draft.
- The app stops requesting the overlay and storage permissions it does not use.
- The Expo native module left on SDK 57 moves to SDK 58.
