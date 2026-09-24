## Context

See `proposal.md` for background and motivation.

Achievements are fetched by `achievementService.getAll()` from the Supabase `public.achievements` table. The database seed table (`20260525000002_achievements.sql`) populated the catalog with Spanish strings (`Primera sangre`, `Gana tu primera partida`, `Velocista`, etc.).

Currently, `AchievementsPage.tsx` displays `{a.name}` and `{a.description}` directly without passing through `react-i18next`. As a result:
- When the user selects English, all 14 achievements remain in Spanish.
- Page chrome ("Total Progress", "Home", "unlocked", "Locked", etc.) is hardcoded in English without translation keys.

## Goals / Non-Goals

**Goals:**
- Provide complete English and Spanish localized strings for all 14 achievements in `apps/desktop/src/locales/en.json` and `apps/desktop/src/locales/es.json`.
- Add dictionary keys for all Achievements view chrome strings (header, back button, progress text, unlock status, relative time labels).
- Update `apps/desktop/src/pages/AchievementsPage.tsx` to dynamically resolve achievement title and description via `t(`achievements.items.${a.id}.name`, { defaultValue: a.name })`.
- Extend `apps/desktop/src/locales/__tests__/localeParity.test.ts` to ensure 100% key parity and coverage of the 14 achievement IDs.
- Support fallback rendering in `apps/web/src/app/achievements/page.tsx`.

**Non-Goals:**
- Modifying the Supabase SQL schema or executing remote database migrations. Localized rendering in the presentation layer is purely declarative and reactive to user language changes.

## Decisions

### Decision 1: Dictionary Structure for Achievements
- **Choice**:
  Under `achievements`:
  ```json
  {
    "achievements": {
      "title": "Achievements",
      "backToHome": "Home",
      "unlockedCount": "{{unlocked}} / {{total}} unlocked",
      "totalProgress": "Total Progress",
      "unlockedChip": "Unlocked",
      "lockedChip": "Locked",
      "loading": "Loading…",
      "errorLoading": "Error loading achievements: {{error}}",
      "time": {
        "today": "today",
        "yesterday": "yesterday",
        "daysAgo": "{{count}} days ago",
        "weekAgo": "1 week ago",
        "weeksAgo": "{{count}} weeks ago"
      },
      "items": {
        "first_blood": { "name": "First Blood", "description": "Win your first match" },
        "speedster": { "name": "Speedster", "description": "Win in fewer than 30 moves" },
        "good_loser": { "name": "Good Sport", "description": "Lose 5 matches without resigning" },
        "on_fire": { "name": "On Fire", "description": "Win 5 matches in a row" },
        "centurion": { "name": "Centurion", "description": "Play 100 matches" },
        "early_bird": { "name": "Early Bird", "description": "Play before 7:00 AM" },
        "showtime": { "name": "Showtime", "description": "Win a small board in 3 moves" },
        "defender": { "name": "Defender", "description": "Block 20 small boards from the opponent" },
        "undefeated": { "name": "Undefeated", "description": "Win 10 matches in a row" },
        "grandmaster": { "name": "Grandmaster", "description": "Reach 2000 ELO" },
        "traveler": { "name": "Globetrotter", "description": "Play against 10 different countries" },
        "diamond": { "name": "Diamond", "description": "Reach the Top 100 on the leaderboard" },
        "terminator": { "name": "Terminator", "description": "Defeat the Expert AI" },
        "precision": { "name": "Flawless", "description": "Win without losing any small board" }
      }
    }
  }
  ```
  Spanish `es.json` mirrors this structure with Spanish equivalents.
- **Rationale**: Keeps achievement translations cleanly grouped and easy to maintain.

### Decision 2: Fallback Handling in AchievementCard
- **Choice**:
  ```typescript
  const name = t(`achievements.items.${a.id}.name`, { defaultValue: a.name });
  const desc = t(`achievements.items.${a.id}.description`, { defaultValue: a.description });
  ```
- **Rationale**: If a new achievement is added in the database before the frontend dictionary is deployed, the UI falls back gracefully to the database-provided string rather than rendering an empty label or missing key.

## Risks / Trade-offs

- **[Risk]**: Key mismatch between `en.json` and `es.json` causing CI failure in `localeParity.test.ts`.
  - **Mitigation**: Add a dedicated automated test in `localeParity.test.ts` checking every achievement ID in both `en.json` and `es.json`.
