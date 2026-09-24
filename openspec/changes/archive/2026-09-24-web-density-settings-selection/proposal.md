## Why

In the web application (`apps/web`), the selection state for configuration options (such as Theme, Density, and Language in Settings) is currently visually inverted: unselected options mistakenly render with a bright blue background due to an improper `.btn` default background, while the active/selected option renders with a subdued, low-contrast gray (`var(--card-hi)`), confusing users into thinking the unselected items are active. Additionally, while `data-density` is synced to `<html>`, multiple web views (including Settings rows, table items, cards, and sidebar elements) hardcode fixed padding and gap values, preventing `compact`, `comfortable`, and `spacious` modes from scaling spacing effectively across the web interface.

## What Changes

- **Option Selection Visual Hierarchy**:
  - Fix default `.btn` styling in `apps/web/src/app/globals.css` so buttons default to neutral card/surface background rather than saturated primary blue.
  - Implement a dedicated segmented option button group / selection affordance for Settings (Theme, Density, Language, etc.) where:
    - **Selected Option**: Displays a high-contrast, prominent active state (accented highlight or strong contrasting fill with clear border/shadow).
    - **Unselected Options**: Display a neutral, muted, low-contrast state with transparent or subtle surface background.
  - Enhance player color selection swatches (Player X and Player O) with unambiguous active rings/indicators across both light and dark themes.
- **Universal Density Scale Compliance (`compact`, `comfortable`, `spacious`)**:
  - Audit and refactor web layouts and components (Sidebar, Settings rows, Ranking/Leaderboard rows, Achievements cards, and form inputs) to consistently utilize `--density-gap`, `--density-pad`, `--density-item-py`, and `--density-btn-py`.
  - Replace hardcoded padding and gap declarations (e.g., fixed `14px 18px` in settings rows, hardcoded table row paddings) with responsive density tokens.
  - Ensure dynamic density updates apply instantly across the whole web interface when switched in Settings.

## Capabilities

### Modified Capabilities
- `ui-design-system`: Extend density requirements to guarantee web application compliance across all components and introduce visual contrast requirements for selected configuration options and segmented controls.

## Impact

- **Web Styles**: `apps/web/src/app/globals.css` (button defaults, segmented controls, density token propagation).
- **Web Components**: `apps/web/src/app/settings/page.tsx`, `apps/web/src/components/layout/Sidebar.tsx`, `apps/web/src/app/ranking/page.tsx`, `apps/web/src/app/achievements/page.tsx`.
- **Tests**: Add unit and visual state assertions verifying density attribute changes and active selection classes/styles in settings.
