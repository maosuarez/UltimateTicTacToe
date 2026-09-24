## Context

See `proposal.md` for background. The web application (`apps/web`) currently has an issue in its styling where base `.btn` elements in `globals.css` default to `background: var(--blue)`. In the Settings view (`apps/web/src/app/settings/page.tsx`), option buttons for Theme, Density, and other settings applied an inline override `style={selected ? { background: 'var(--card-hi)' } : undefined}`. Consequently, unselected options rendered in saturated bright blue, while selected options rendered in muted dark gray, completely inverting the visual hierarchy.

Additionally, while `data-density` is set on the root element by `useSettingsDomSync`, several web views hardcode layout paddings and gaps (e.g. `padding: '14px 18px'` in settings rows, `padding: '10px 14px'` in ranking rows), bypassing `--density-pad` and `--density-gap` and preventing the `compact`, `comfortable`, and `spacious` modes from scaling the entire web interface as intended.

## Goals / Non-Goals

**Goals:**
- Fix the visual hierarchy of option selectors so the active/selected option is prominent, strong, and high-contrast, while unselected options remain neutral and subdued.
- Correct `.btn` default background in `apps/web/src/app/globals.css` to neutral card/surface styling, reserving primary blue for `.btn.primary`.
- Implement a dedicated segmented option button group styling for option pickers (Theme, Density, Language) across light and dark themes.
- Guarantee full density scaling (`compact`, `comfortable`, `spacious`) across the web interface by replacing hardcoded margins, paddings, and gaps with CSS density tokens (`--density-pad`, `--density-gap`, `--density-item-py`, `--density-btn-py`).
- Improve active selection indicators for player color circles (X and O swatches) with high-contrast dual-layer rings.

**Non-Goals:**
- Redesigning the entire settings page layout or navigation architecture.
- Changing game board grid dimensions or cell coordinate math (board scaling is governed by container queries).

## Decisions

### Decision 1: Neutral Base Button Style in Web Globals CSS
- **Choice:** Change `.btn` in `apps/web/src/app/globals.css` to use `background: var(--card); border: 1px solid var(--border); color: var(--text);`, matching desktop's `globals.css`. Primary accent buttons will explicitly use `.btn.primary`.
- **Rationale:** Prevents arbitrary unstyled or secondary buttons from inheriting vibrant primary blue. Unselected option buttons naturally remain neutral.
- **Alternatives considered:**
  - *Adding inline neutral backgrounds to every unselected button:* Fragile, verbose, and leaves other unselected buttons across web vulnerable to the same styling defect.

### Decision 2: Segmented Option Control Component / Styling
- **Choice:** Standardize option groups in Settings into a segmented control container:
  - Track: `background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--r-md); padding: 3px; display: inline-flex; gap: 4px;`
  - Active button: `background: var(--card-hi); border: 1px solid var(--border-hi); color: var(--text); font-weight: 700; box-shadow: 0 1px 3px rgba(0,0,0,0.3);` (or accented active pill)
  - Inactive button: `background: transparent; border: 1px solid transparent; color: var(--text-2); font-weight: 500;`
- **Rationale:** Establishes unmistakable visual hierarchy where the active choice is prominent and unselected options sit calmly in the background. Works cleanly across both Dark and Light themes.
- **Alternatives considered:**
  - *Standard HTML radio buttons:* Less modern and inconsistent with the desktop UI design system.

### Decision 3: Density Token Integration Across Web Components
- **Choice:** Audit and update web components to bind layout spacing directly to density custom properties:
  - `SettingsRow`: `padding: calc(var(--density-pad) + 2px) 18px; gap: var(--density-gap);`
  - `ranking/page.tsx` table rows: `padding: var(--density-item-py) 14px; gap: var(--density-gap);`
  - `achievements/page.tsx` cards: `padding: calc(var(--density-pad) + 6px);`
  - `Sidebar.tsx` navigation & friend list items: use `var(--density-item-py)`.
- **Rationale:** Ensures switching between `compact` (4px/6px/8px), `comfortable` (7px/9px/10px/12px), and `spacious` (10px/12px/18px) dynamically compresses or expands spacing throughout the app, fulfilling the density setting contract.
- **Alternatives considered:**
  - *Scaling font sizes with density:* Excluded because density should adjust information spacing and padding, not typography proportions.

## Risks / Trade-offs

- **[Risk] Existing `.btn` Elements Missing `.primary` Class**: Any button previously relying on the incorrect base `.btn` blue background might become neutral gray.
  - *Mitigation*: Audit all web pages and explicitly ensure call-to-action buttons (e.g. "Create Game", "Join", "Sign In", "Save") specify `.btn.primary`.
- **[Risk] Layout Jitter on Density Change**: Rapidly toggling density could cause abrupt layout shifts.
  - *Mitigation*: Layout transitions are driven by standard CSS variable cascade with fast transition easing (`var(--t-fast)`), ensuring smooth, instantaneous adjustments without layout thrashing.
