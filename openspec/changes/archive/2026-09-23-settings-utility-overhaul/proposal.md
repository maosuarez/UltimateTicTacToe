## Why

Multiple configuration controls in the Settings view currently do not produce their intended effect. Specifically, the UI Density option (`compact`, `comfortable`, `spacious`) sets a DOM attribute with no corresponding CSS rules; the Player X color only tints the piece icon rather than driving the primary application theme; the Audio section provides volume sliders for procedural audio without clearly communicating its experimental state or providing asset specifications; the Accessibility section does not stop prominent continuous animations (such as the floating mosquito in the friends sidebar); and the desktop application auto-updater readiness requires formal confirmation.

Overhauling these settings ensures that user preferences genuinely transform the application's appearance, accessibility, and theming predictably across desktop and web.

## What Changes

1. **Functional UI Density**:
   - Introduce CSS rules targeting `[data-density="compact"]`, `[data-density="comfortable"]`, and `[data-density="spacious"]` that adjust component padding, margins, gap tokens, nav item heights, and card spacing.

2. **Master Dynamic Primary Color (Driven by Player X)**:
   - Elevate `colorX` to drive the application's primary theme tokens: `--primary`, `--primary-hi` (hover), `--primary-dim` (glows/rings/active backgrounds), and `--blue` equivalents.
   - All primary buttons (`.btn.primary`), active sidebar items, focus rings, hover borders, and accent gradients migrate to react to the selected `colorX` dynamically.

3. **Audio Section Transparency & Asset Prompts**:
   - Mark the Audio section with an explicit informational chip indicating procedural synthesis / in-development status.
   - Create structured prompt specifications in `/docs/audio-prompts/` providing prompt directives, audio duration, aesthetic tone, and delivery formats for each sound effect (move click, sub-board capture, victory fanfare, defeat sound, match alert, countdown tick) and ambient music loop.

4. **Functional Accessibility & Reduced Motion**:
   - Connect the `reduceMotion` accessibility preference to disable all continuous loops (including the floating mosquito in the friends list), suppress CSS keyframe pulse/spin animations, eliminate transform hops on card hovers, and provide a calmer, linear interface.

5. **Desktop Auto-Updater Verification**:
   - Confirm and document that the desktop in-app auto-updater (`@tauri-apps/plugin-updater` polling `/api/updater-manifest`) continues to verify signed binaries and install in-place seamlessly without conflict from the web `.zip` downloads.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-design-system`: Updates the visual theming requirements so that Player X's color dynamically drives the entire application primary accent token system (buttons, hovers, active items, borders), establishes functional density scaling rules, and formalizes reduced motion behavior.

## Non-goals
- Implementing footer shortcut navigation and footer version display (deferred to a separate change as requested).
- Bundling heavy WAV/MP3 files directly into the repository in this step (prompts and specifications are generated in `/docs/audio-prompts/`).

## Acceptance Criteria
- Selecting `compact`, `comfortable`, or `spacious` in Settings visually adjusts the spacing and density of the layout.
- Changing `colorX` in Settings instantly recolors primary buttons, active navigation indicators, hover states, and focus rings across the app.
- When `reduceMotion` is enabled, the friends list mosquito animation stops, pulse/spin animations freeze, and transitions are minimized.
- The Audio settings section displays a clear indicator explaining the procedural/in-development state.
- Structured audio generation prompt documents are created in `/docs/audio-prompts/`.
