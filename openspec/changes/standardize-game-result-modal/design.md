## Context

See `proposal.md` for motivation and background.

Currently, the match conclusion modal in `apps/desktop/src/App.tsx` (lines 120–330) defines an inline `ResultModal` that is displayed when `modal === 'victory' | 'defeat' | 'draw'`. The modal has two major visual and architectural defects:
1. **Broken CSS Token Reference**: The container specifies `background: var(--bg-2), ${bgMap[kind]}`, but `--bg-2` is undefined in the design system tokens (`tokens.css` / `globals.css`). Browsers fail to parse the invalid multi-background declaration, rendering the modal body completely transparent. The modal therefore relies solely on the backdrop overlay, appearing heavily washed-out and translucent in dark mode and illegible in light mode.
2. **Logic & Modularity Deficits**:
   - `App.tsx` exceeds 1200 lines, violating the project standard of $\le 150$ lines per component.
   - In `apps/desktop/src/pages/GamePage.tsx`, games against the AI bot (`mode === 'ai'`) unconditionally invoke `openModal('victory')` even when the bot defeated the player.
   - `apps/web/src/app/play/page.tsx` lacks `ResultModal` entirely, rendering an ad-hoc 320px inline dialog with minimal statistics and no visual parity.

## Goals / Non-Goals

**Goals:**
- Extract `ResultModal` into a dedicated, modular component under 150 lines per file adhering to AGENTS.md rules.
- Fix background surface layering using valid tokens (`--surface` or `--card`), ensuring 100% opacity, crisp contrast, and theme-adaptive styling across light and dark modes.
- Accurately determine and display outcome states (Victory vs Defeat vs Draw) across AI, Online, and Local game modes.
- Bring the full `ResultModal` experience to `apps/web` for desktop/web visual parity.
- Clean up lingering invalid `--bg-2` references in other modal dialogs (e.g., `ActiveMatchBlockedModal`).

**Non-Goals:**
- Changing database persistence schemas for matches or match moves.
- Modifying game engine rules or sub-board win evaluation algorithms.
- Redesigning in-match board rendering or procedural audio triggers.

## Decisions

### 1. Layered Opaque CSS Background Styling
**Decision:** Configure the modal surface using explicit layered CSS properties:
```css
background-color: var(--surface);
background-image: radial-gradient(ellipse at top, <glow_color>, transparent 70%);
box-shadow: var(--shadow-lg);
border: 1px solid var(--border);
```
Where `<glow_color>` is:
- Victory: `rgba(34, 197, 94, 0.22)`
- Defeat: `rgba(239, 68, 68, 0.22)`
- Draw: `rgba(161, 161, 170, 0.15)`

For the backdrop overlay, use `var(--overlay)` (`rgba(8, 8, 10, 0.72)` in dark mode and `rgba(255, 255, 255, 0.72)` in light mode) combined with `backdrop-filter: blur(8px)`, ensuring high contrast against the board in both themes.

*Alternatives considered:*
- Adding `--bg-2` to `tokens.css`: Rejected because `--surface`, `--surface-2`, and `--card` already fulfill the token hierarchy; introducing another surface token without semantic purpose adds confusion.

### 2. Standalone Component Structure & Decomposition
**Decision:** Create `ResultModal.tsx` in `apps/desktop/src/components/game/ResultModal.tsx` and `apps/web/src/components/game/ResultModal.tsx`.
To satisfy the 150-line component rule, `PlayerResult` and the summary stat item will be cleanly structured as sub-elements within or alongside the modal.

Props interface:
```typescript
export interface ResultModalProps {
  kind: 'victory' | 'defeat' | 'draw';
  winner: Player | 'draw';
  terminationReason: TerminationReason | null;
  playerX: string;
  playerO: string;
  xCaptures: number;
  oCaptures: number;
  movesCount: number;
  timeX: number;
  timeO: number;
  initialTime: number;
  mode: 'local' | 'ai' | 'online' | 'custom_agent';
  onClose: () => void;
  onRematch?: () => void;
  onBackToBuilder?: () => void;
  blueColor: string;
  redColor: string;
  onNavigateHome: () => void;
  onNavigateReplay?: () => void;
}
```

### 3. Cross-Mode Outcome Logic Resolution
**Decision:** Refactor the completion handler in `GamePage.tsx` (and web play page) to map outcomes cleanly:
- `draw`: `openModal('draw')`
- `online`: `gameWinner === mySide ? 'victory' : 'defeat'`
- `ai` / `custom_agent`: `gameWinner === 'X' ? 'victory' : 'defeat'` (since human plays as Player X)
- `local`: `openModal('victory')` with local mode labeling ("Winner: Player X", "Local Match")

## Risks / Trade-offs

- **[Risk] Web vs Desktop Navigation differences**: Desktop uses an internal string router (`navigate(ScreenName)`), while Web uses Next.js app router (`useRouter()`).
  - *Mitigation:* The `ResultModal` component accepts callback handlers (`onNavigateHome`, `onNavigateReplay`) rather than tying itself to desktop's `ScreenName` type directly.
- **[Risk] Regression in key listener**: Users expect `Escape` to close the modal.
  - *Mitigation:* Standardize `Escape` key listeners with comprehensive unit tests for mount/unmount lifecycle.
