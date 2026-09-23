## Why

In both desktop and web applications, the "Create Game" view (`CreatePage.tsx` and `app/create/page.tsx`) contains several usability defects and dead features:
1. Keyboard shortcuts are rendered with hardcoded `<Kbd>Ctrl</Kbd><Kbd>Enter</Kbd>` labels, failing to adapt to macOS where users expect `⌘` or `Cmd` instead of `Ctrl`.
2. The shortcut display is perceived as static text: shortcuts do not provide visual feedback, clicking on them does nothing, and keyboard event handlers lack `e.preventDefault()`, causing inconsistent execution or browser default behavior.
3. The "My Templates" and "Save as template" features are clutter that adds no value to the core experience; they use localized storage keys without purpose and complicate the sidebar.

Removing the template code and modernizing the keyboard shortcuts with OS-adaptive detection and interactive action triggers will streamline the match creation flow across both platforms.

## What Changes

- **OS-Adaptive Shortcut Display**: Dynamically detect the user's platform (macOS vs Windows/Linux) to render `⌘` / `Cmd` or `Ctrl` accordingly.
- **Active & Interactive Shortcuts**:
  - Ensure global keyboard listeners reliably intercept `(metaKey || ctrlKey) + Enter` and `Escape`, prevent default browser actions, and trigger match creation or cancellation.
  - Make the shortcut badges/rows clickable buttons with hover states so mouse/touch users can also trigger "Create game" and "Cancel" directly from the shortcuts card.
  - Guard shortcut creation against disabled states (e.g. empty player name or blocked active matches).
- **Removal of Game Templates Feature**:
  - Delete `GameTemplate` type definitions, storage keys (`tricki_templates`, `tricki_web_templates`), template loading/saving helpers, and component state from both desktop and web create views.
  - Remove "Save as template" button from the Summary card.
  - Remove "My Templates" card entirely from the sidebar panel.
  - Clean up any legacy template items from `localStorage`.

## Capabilities

### New Capabilities
<!-- None; this is a refactor and enhancement of existing UI views -->

### Modified Capabilities
- `ui-design-system`: Add requirements for OS-adaptive keyboard shortcut representations, interactive shortcut triggers, and streamlined match creation layout without legacy template components.

## Non-Goals
- Changing game rules, match modes, or room creation networking.
- Altering the Lobby, Join, or Game screens.
- Introducing cloud-synced game presets.

## Acceptance Criteria
- On macOS, the create game shortcut displays `Cmd` / `⌘` + `Enter`; on Windows and Linux, it displays `Ctrl` + `Enter`.
- Pressing the shortcut combination or clicking the shortcut element triggers match creation if the form is valid, and does nothing if creation is disabled.
- Pressing `Esc` or clicking the Cancel shortcut returns the user to the Home view.
- The "Save as template" button and "My Templates" list are completely absent from both desktop and web create pages.
- Legacy `tricki_templates` and `tricki_web_templates` keys are cleaned up from `localStorage`.

## Impact
- Desktop App: `apps/desktop/src/pages/CreatePage.tsx`.
- Web App: `apps/web/src/app/create/page.tsx`.
- UI Components/Utilities: Potential OS detection helper or reusable shortcut component in packages or apps.
