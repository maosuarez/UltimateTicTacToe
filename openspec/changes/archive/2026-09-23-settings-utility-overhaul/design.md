## Context

See `proposal.md` for background. The current application contains several user settings in `settingsStore.ts` (`density`, `colorX`, `colorO`, `reduceMotion`, audio volumes) that do not yet exert complete or perceptible control over the application styling and behavior. This design establishes how each setting translates directly into CSS tokens, DOM attributes, audio documentation, and accessibility guarantees across `apps/desktop` and `apps/web`.

## Goals / Non-Goals

**Goals:**
- Make UI Density (`compact`, `comfortable`, `spacious`) visibly change layout spacing, nav heights, and card gaps.
- Cascade `colorX` as the master primary color of the application (`--primary`, `--primary-hi`, `--primary-dim`), recoloring buttons, active items, and focus indicators.
- Provide comprehensive prompt engineering documents in `/docs/audio-prompts/` to generate custom audio assets and label current audio as procedural.
- Ensure `reduceMotion` stops continuous decorative animations (including the friends list mosquito) and transitions.
- Validate and document the in-app desktop auto-update mechanism.

**Non-Goals:**
- Footer shortcuts and version indicator fixes (deferred to separate change).
- Embedding large binary audio files into git.

## Decisions

### Decision 1: Tokenized Density System via Root `data-density`
In `tokens.css` and `globals.css`, declare density-responsive CSS variables:
```css
:root {
  --density-gap: 12px;
  --density-pad: 12px;
  --density-item-py: 7px;
  --density-btn-py: 9px;
}

[data-density="compact"] {
  --density-gap: 6px;
  --density-pad: 8px;
  --density-item-py: 4px;
  --density-btn-py: 6px;
}

[data-density="spacious"] {
  --density-gap: 18px;
  --density-pad: 18px;
  --density-item-py: 10px;
  --density-btn-py: 12px;
}
```
Apply these variables to sidebar items (`.nav-item`), buttons (`.btn`), cards (`.card`), and row elements so the UI noticeably tightens or breathes based on user selection.

### Decision 2: Dynamic Primary Palette Synchronization
Instead of hardcoding `--blue` as the application accent, synchronize `--primary` and alias `--blue` dynamically to `colorX`:
- Compute `--primary-hi` (lighter hover tone) using CSS `color-mix(in srgb, var(--primary) 85%, white)` or JS-calculated hex.
- Compute `--primary-dim` (subtle active background / ring) using `color-mix(in srgb, var(--primary) 15%, transparent)`.
- Set these on `document.documentElement` alongside `--blue`, `--blue-hi`, and `--blue-dim`.
- All `.btn.primary`, `.nav-item.active`, `:focus` borders, and selection highlights inherit the user's chosen `colorX`.

### Decision 3: Audio Status & Prompt Specifications
- In Settings > Audio: Add a clear status pill badge: `"Procedural Audio (In Development)"` with an explanatory note.
- Create structured prompt files in `/docs/audio-prompts/`:
  - `ambient-music.md`: Specifications for ambient loop (style: sci-fi minimalist chill, synth pads, 70-80 BPM, 60s seamless loop).
  - `gameplay-sfx.md`: Specifications for piece move click (clean tactile snap), sub-board capture (harmonious chime), and invalid move (soft low thud).
  - `outcomes-sfx.md`: Specifications for victory fanfare, defeat sting, and match-found chime.

### Decision 4: Functional Reduced Motion & Linear Aesthetics
- Set `data-reduce-motion="true"` on `<html>` whenever `reduceMotion === true`.
- Assign `.mosquito-fly` animation to a discrete class in `globals.css`:
  ```css
  @keyframes mosquito-fly { /* ... */ }
  .anim-mosquito { animation: mosquito-fly 3s ease-in-out infinite; }
  [data-reduce-motion="true"] .anim-mosquito,
  [data-reduce-motion="true"] .pulse-blue,
  [data-reduce-motion="true"] .spin {
    animation: none !important;
  }
  ```
- Suppress hover transitions and card translation jumps when `reduceMotion` is active.

### Decision 5: Auto-Updater Verification
- Document the verification that the Tauri v2 updater (`@tauri-apps/plugin-updater`) reads `/api/updater-manifest`.
- Clarify that the desktop updater directly consumes the raw signed `.exe` / `.app.tar.gz` / `.AppImage` with Minisign signatures, completely independent of the web `.zip` downloads.

## Risks / Trade-offs

- **[Risk] CSS `color-mix()` browser support**
  → *Mitigation*: `color-mix()` is supported in all modern browsers (Chrome 111+, Safari 16.2+, Firefox 113+) and Tauri v2 (WebKitGTK/WebView2). Fallback hex colors can be provided.
