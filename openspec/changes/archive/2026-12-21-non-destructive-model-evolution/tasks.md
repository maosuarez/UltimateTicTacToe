# Tasks

- [x] 1. Types: add `status`/`retiredReason` to model types (`packages/types`, Rust).
- [x] 2. IR: implement `migrate(ir) -> Result<IrModel, Retired>` per version in `ir.rs` and the TS builder; shared vectors in `test-vectors/ir/migrations/`; tests in both languages.
- [x] 3. Local library: replace purge with retirement; UI badge + export for retired models; i18n. Export copies the exact saved JSON to the clipboard; the app has no file-save plugin.
- [x] 4. Supabase migration: add `status`, `retired_reason`; change FKs from tournament history to `ai_models` so retiring/never deleting preserves history; update `register_ai_model` / listing RPCs to exclude retired models from playable lists. Test on a branch DB first.
  - Tested with `supabase/tests/model_retirement.test.sql` in a scratch Postgres 16. Apply it to the real project BEFORE releasing the desktop app: the app now reads `ai_models.status`.
- [x] 5. `CONTRIBUTING.md`: "no destructive user-data migrations" rule + PR template checkbox.
- [x] 6. `cargo test`, `pnpm tsc --noEmit` (all apps).

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
