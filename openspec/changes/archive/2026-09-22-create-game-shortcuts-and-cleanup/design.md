## Context

The "Create Game" view across both desktop (`apps/desktop/src/pages/CreatePage.tsx`) and web (`apps/web/src/app/create/page.tsx`) allows users to select game mode, AI difficulty (desktop only), and time control settings. However, the sidebar suffers from dead features and static shortcut presentation:
- The keyboard shortcut hints hardcode `Ctrl + Enter` regardless of whether the user is on macOS or Windows/Linux.
- Keyboard event handlers lack `e.preventDefault()`, which causes erratic browser behavior, and ignore whether form creation is currently disabled.
- The shortcuts card is purely static and non-interactive; users clicking the shortcut element receive no response.
- A "My Templates" feature and "Save as template" action persist serialized settings into `localStorage` keys (`tricki_templates` / `tricki_web_templates`). This feature is unused, unmaintained, and clutters the interface.

## Goals / Non-Goals

**Goals:**
- Provide client-side OS detection to dynamically render `⌘` (or `Cmd`) on macOS and `Ctrl` on Windows/Linux for keyboard shortcut labels.
- Make the keyboard shortcut listeners robust with `e.preventDefault()`, guarded execution against disabled form states, and full cleanup.
- Make the shortcut card rows interactive (clickable with hover feedback) to perform "Create game" and "Cancel / Return to Home".
- Completely remove the templates feature (types, storage helpers, state, buttons, and UI cards) from both desktop and web create views, and clean up lingering `localStorage` keys.

**Non-Goals:**
- Modifying game lobby mechanics, matchmaking, or active game session resumption.
- Changing game modes or time control presets.
- Introducing cloud-synced game configuration profiles.

## Decisions

### 1. Platform Detection Helper
- **Choice**: Implement an `isMacPlatform()` utility:
  ```ts
  export function isMacPlatform(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const platform = (navigator as unknown as { userAgentData?: { platform?: string } }).userAgentData?.platform
      ?? navigator.platform
      ?? navigator.userAgent
      ?? '';
    return /mac/i.test(platform);
  }
  ```
- **Rationale**: Works seamlessly in both Tauri (desktop Chromium webview on macOS/Windows/Linux) and Next.js (web browser on any client platform) without external dependencies.
- **Display**: When `isMacPlatform()` is true, render `<Kbd>⌘</Kbd><Kbd>Enter</Kbd>` (or `Cmd`); otherwise render `<Kbd>Ctrl</Kbd><Kbd>Enter</Kbd>`.

### 2. Functional & Accessible Shortcut Trigger
- **Keyboard Listener**:
  ```ts
  const handleKeyDown = (e: KeyboardEvent): void => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isDisabled) void handleCreate();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  };
  ```
- **Interactive Shortcut Rows**:
  Wrap the shortcut rows in styled interactive elements (`role="button"`, hover background, pointer cursor) so mouse/touch users clicking the row immediately trigger the corresponding action.
- **Disabled State Guard**:
  When `isDisabled` is true (e.g. invalid player name or missing room host function), the "Create game" shortcut row reflects reduced opacity and clicking or pressing the shortcut does nothing.

### 3. Removal of Templates Code & Storage Cleanup
- **Choice**: Eliminate all template logic from `CreatePage.tsx` (desktop) and `page.tsx` (web):
  - Remove `GameTemplate` type definitions.
  - Remove `loadTemplates()`, `saveTemplates()`, and `TEMPLATES_KEY`.
  - Remove `templateSaved` and `templates` state variables.
  - Remove `handleSaveTemplate` and `handleApplyTemplate` methods.
  - Remove the "Save as template" button from the Summary card.
  - Remove the "My Templates" card from the sidebar panel.
  - In a mount effect, execute `try { localStorage.removeItem('tricki_templates'); localStorage.removeItem('tricki_web_templates'); } catch {}` to clear legacy residue.
- **Rationale**: Simplifies the component by over 70 lines of dead code per platform and declutters the sidebar, leaving a clean 2-column configuration layout.

## Risks / Trade-offs

- **[Risk] User expecting custom saved presets** → *Mitigation*: The user explicitly stated templates serve no purpose and must be removed; the core time presets (Blitz, Rapid, Custom) already provide immediate configuration.
- **[Risk] Shortcut collision with browser default shortcuts** → *Mitigation*: Calling `e.preventDefault()` prevents browsers from executing default Enter/Esc handlers.
