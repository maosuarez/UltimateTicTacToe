## Why
On tall windows Global Ranking and Create Game kept everything at the top in two columns and left the lower half empty.

## What Changes
- Ranking: the podium is centered on top and the list takes the full width below it. The podium scrolls with the page.
- Create Game: one centered column with who plays whom, the modes as tabs, the options and the way to start, which stays in view.
- Create Game loses the summary and the shortcuts card. The rival shows the terms of the match and the main button shows its keys. `Esc` still leaves.

## Impact
- `packages/ui/src/screens.css`, and the Create components of desktop and web. The mobile app does not change.
