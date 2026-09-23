## Context

See `proposal.md` for background. The statusbar at the bottom of the desktop application (`apps/desktop/src/App.tsx`) currently renders a hardcoded string `v0.3.0` and a non-interactive `<div className="pill"><Icon name="kbd" /><Kbd>?</Kbd><span>shortcuts</span></div>`. This design details how the runtime version is dynamically fetched and how keyboard shortcuts and a 10-second auto-dismissing visual guide overlay are implemented.

## Goals / Non-Goals

**Goals:**
- Dynamically display the installed application version from `@tauri-apps/api/app` (`getVersion()`) in the statusbar.
- Provide accessible single-key / chorded keyboard shortcuts for fast screen navigation.
- Implement an interactive statusbar shortcuts trigger that opens a 10-second auto-dismissing guide overlay.
- Ensure all shortcuts are safely ignored when user input focus is captured by form fields.

**Non-Goals:**
- Custom shortcut re-mapping or binding editor.
- Keyboard-only gameplay move coordinate inputs (mouse board interaction remains unchanged).

## Decisions

### Decision 1: Dynamic Version Hook & State
In `apps/desktop/src/App.tsx`:
```tsx
import { getVersion } from '@tauri-apps/api/app';

const [appVersion, setAppVersion] = useState<string>('0.4.0');
useEffect(() => {
  void getVersion()
    .then((ver) => { if (ver) setAppVersion(ver); })
    .catch(() => {});
}, []);
```
The statusbar renders `<span>v{appVersion}</span>`, remaining accurate across releases without manual string edits.

### Decision 2: Global Navigation Hotkey Mapping
Implement global keyboard listener in `apps/desktop/src/hooks/useGlobalShortcuts.ts`:
- **Navigation Targets:**
  - `H` or `Alt+1` → Home
  - `P` or `Alt+2` → Play (Game)
  - `C` or `Alt+3` → Create Game
  - `J` or `Alt+4` → Join Game
  - `A` or `Alt+5` → Achievements
  - `R` or `Alt+6` → Global Ranking
  - `S` or `Ctrl+,` → Settings
  - `?` → Toggle Shortcuts Guide
- **Input Guard:**
  ```ts
  const isInputActive = () => {
    const el = document.activeElement;
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el?.getAttribute('contenteditable') === 'true';
  };
  ```
  If an input element is active, shortcut triggers are completely bypassed.

### Decision 3: 10-Second Auto-Dismissing Shortcuts Guide (`ShortcutsGuideOverlay`)
- Triggered by clicking the statusbar shortcuts pill or pressing `?`.
- Renders an elegant floating card overlay positioned above the statusbar or centered with backdrop filter.
- Runs a 10,000ms timer (`setTimeout`) to automatically hide the guide.
- Displays a visual 10-second countdown indicator or progress bar.
- Immediately closes when user presses `Escape`, clicks outside the guide, or selects any destination.

## Risks / Trade-offs

- **[Risk] Single key shortcuts interfering with game typing or chat**
  → *Mitigation*: The input guard checks `document.activeElement`. Additionally, when an online game or chat input is focused, typing characters does not fire navigation.
