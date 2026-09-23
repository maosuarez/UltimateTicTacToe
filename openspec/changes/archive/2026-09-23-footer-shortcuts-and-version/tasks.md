## 1. Dynamic Version in Statusbar

- [x] 1.1 Implement dynamic runtime version retrieval in `apps/desktop/src/App.tsx` using `@tauri-apps/api/app` (`getVersion()`) and replace the hardcoded `v0.3.0` in the statusbar footer; verify statusbar reflects current version (0.4.0).

## 2. Keyboard Navigation Shortcuts

- [x] 2.1 Implement `useGlobalShortcuts` hook in `apps/desktop/src/hooks/useGlobalShortcuts.ts` with navigation hotkeys (`H` for Home, `P` for Play, `C` for Create, `J` for Join, `A` for Achievements, `R` for Ranking, `S` for Settings) and input focus guard; verify hotkeys trigger screen changes.
- [x] 2.2 Wire `useGlobalShortcuts` into `apps/desktop/src/App.tsx` and verify hotkeys are suppressed when focus is captured by `<input>` or `<textarea>`.

## 3. 10-Second Interactive Shortcuts Guide Overlay

- [x] 3.1 Create `ShortcutsGuideOverlay` component in `apps/desktop/src/components/navigation/ShortcutsGuideOverlay.tsx` displaying the cheat-sheet with a 10-second auto-dismiss timeout; verify automatic dismissal after 10 seconds.
- [x] 3.2 Wire the statusbar shortcuts pill (`<Icon name="kbd" /><Kbd>?</Kbd>`) and the `?` hotkey to toggle the shortcuts guide overlay; verify mouse click, `?` key, and `Escape` dismissal.

## 4. Verification & Testing

- [x] 4.1 Add unit tests for `useGlobalShortcuts` verifying navigation dispatch and input element isolation; verify tests pass.
- [x] 4.2 Run workspace compilation check with `pnpm tsc --noEmit`; verify 0 type errors.
