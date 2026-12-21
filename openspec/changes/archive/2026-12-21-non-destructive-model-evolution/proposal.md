# Proposal

> Priority: **P1**. Source: technical evaluation 2026-12-18, finding #8 (destructive schema evolution). Order: 12 of 14.

## Why

When black-box node kinds were removed, `supabase/migrations/20260925000001_purge_black_box_models.sql` permanently deleted every registered model using them, cascading to `tournament_standings` and `tournament_participants`; the desktop app also purges them from the local library (`visual-ai-builder` → "Purge of Black-Box Models"). The IR already has versioning (`IR_VERSION = 3`, `SUPPORTED_IR_VERSIONS = [1, 2, 3]`), but there is no rule against deleting user work when a feature is removed. Today's models are hand-built; once they carry trained parameters that cost hours to produce, a repeat would be unacceptable. Historical tournament results also vanished.

## What Changes

- New rule: a schema/IR evolution SHALL NOT delete user models or the tournaments that reference them. A removed or unsupported feature makes a model **retired**: kept, listed with a reason, exportable, not playable/registrable until migrated.
- Each IR version bump ships a pure, tested migration function `migrate_vN_to_vN+1` (Rust, mirrored in TS where the builder needs it) using shared vectors in `test-vectors/ir/`; when an automatic migration is impossible the model becomes retired, never deleted.
- Database: `ai_models` gets `status ('active' | 'retired')` and `retired_reason`; standings referencing retired models are preserved (no new `ON DELETE CASCADE` from models to tournament history). A migration-review checklist item forbids `DELETE FROM ai_models` / `user_*` data in migrations without an explicit, reviewed exception.
- Local library: replaces the purge with retirement.

## Non-goals

- Restoring models already deleted by the 2026-09-25 purge (data is gone; out of scope).
- Format for learned weights (RL pivot, separate proposal).

## Acceptance Criteria

- Loading a v1 IR that uses a removed kind shows it as retired with the reason; it can be exported as JSON; it cannot start a game or be registered.
- A test migrates every fixture in `test-vectors/ir/` from each supported version to the current one, in Rust and TS, with identical output.
- After the DB migration, retiring a model leaves its past standings intact (SQL test via `supabase db test` or a scripted check).
- `project-governance` contributor docs include the "no destructive data migrations" rule.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `visual-ai-builder`: replaces "Purge of Black-Box Models" with non-destructive retirement and adds versioned IR migrations.

## Impact

- `apps/desktop/src-tauri/src/agents/ir.rs`, desktop builder library store/service
- `supabase/migrations/` (new migration: `status`, `retired_reason`, FK behaviour review)
- `test-vectors/ir/`, `CONTRIBUTING.md`
