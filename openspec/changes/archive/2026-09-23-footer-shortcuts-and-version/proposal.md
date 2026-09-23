## Why

The desktop statusbar footer currently displays a hardcoded version string (`v0.3.0`) which desynchronizes from actual releases (such as `v0.4.0`). Additionally, the statusbar features a keyboard shortcuts badge (`? shortcuts`) that is purely decorative: it has no click action, registers no navigation shortcuts, and provides no visual guide for users wishing to navigate the app via keyboard.

Implementing dynamic version display and functional navigation shortcuts with a 10-second auto-dismissing visual guide elevates the desktop UX and provides immediate keyboard accessibility.

## What Changes

- **Dynamic Statusbar Version**:
  - Replace the hardcoded `<span>v0.3.0</span>` in `apps/desktop/src/App.tsx` with dynamic version resolution via `@tauri-apps/api/app` (`getVersion()`), falling back gracefully to the package metadata.

- **Global Screen Navigation Shortcuts**:
  - Implement global keyboard shortcuts allowing users to jump between primary application screens:
    - Home (`H` or `Alt+1`)
    - Play / Active Game (`P` or `Alt+2`)
    - Create Game (`C` or `Alt+3`)
    - Join Game (`J` or `Alt+4`)
    - Achievements (`A` or `Alt+5`)
    - Global Ranking (`R` or `Alt+6`)
    - Settings (`S` or `Ctrl+,`)
  - Ensure shortcuts are ignored when typing in text inputs or dialog modals.

- **10-Second Interactive Shortcuts Guide**:
  - Clicking the statusbar keyboard pill or pressing `?` (Shift + /) reveals a clean floating shortcuts cheat-sheet overlay.
  - The cheat-sheet automatically fades out and dismisses after 10 seconds, or immediately upon pressing `Escape`, clicking anywhere outside, or selecting a navigation target.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-design-system`: Expands the `Interactive Shortcut Controls and Key Navigation` requirement to include global screen navigation keybindings and the 10-second statusbar shortcut guide overlay.

## Non-goals
- In-game cell placement via keyboard numbers (sub-board mouse click and tactile play remain the standard).
- User-rebindable key mappings in settings (preset standard shortcuts).

## Acceptance Criteria
- The statusbar displays the true runtime version (e.g. `v0.4.0`) dynamically.
- Pressing `?` or clicking the statusbar keyboard badge displays the shortcuts guide modal/toast for 10 seconds.
- Keyboard navigation shortcuts successfully switch views between Home, Play, Create, Join, Achievements, Ranking, and Settings.
- Shortcuts are bypassed when focus is inside text inputs (`<input>`, `<textarea>`).
