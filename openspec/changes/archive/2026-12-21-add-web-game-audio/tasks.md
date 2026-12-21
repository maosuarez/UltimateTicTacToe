# Tasks

## 1. Service

- [x] 1.1 Port desktop's audio service, creating the audio context on first interaction and doing nothing when Web Audio is unavailable; verify with a mocked `AudioContext`.
- [x] 1.2 Port `useAudioSync` and mount it once; verify with tests that volume and mute reach the service.

## 2. Triggers

- [x] 2.1 Play sounds for own and remote moves, captures, results and match found, once per event and not when a game is restored; verify with tests that count calls.
- [x] 2.2 Start and stop the music with visibility and settings; verify with a hook test, then listen in a browser.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
