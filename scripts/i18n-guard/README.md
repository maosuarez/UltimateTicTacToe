# i18n guard

Checks shared by the apps, run from each app's test suite (vitest; jest in mobile, see `apps/mobile/i18nGuard.config.ts`) (CI already runs `pnpm -r test`).
It needs only Node and the TypeScript parser every app already installs.

What it checks (`guard.ts`):

- **Hardcoded text**: JSX text, `aria-label` / `title` / `placeholder` / `alt` (and friends) literals, visible strings in
  `label:` / `title:` / `message:` style properties and in `setError(...)`-style calls, labels chosen by a condition or `??` fallback,
  `document.title = '…'`, and `toLocale*` / `Intl` with a fixed or implicit locale.
- **Dictionaries**: same keys in every language (plural suffixes aside), same `{{variables}}` and `<tags>`, and the plural forms each language needs.
- **Keys in use**: every `t('…')` key exists, and no key is left unused.

Using it in an app: copy `apps/web/src/__tests__/i18nGuard.config.ts` and `i18nGuard.test.ts`, point `srcDir` and `localeFiles`
at the app, and list that app's exceptions (`allowedTexts`, `allowedFiles`, `unusedAllowed`), each with a reason.
The checks fail on a new hardcoded text, so keep the exception lists short.

An app can also list `extraTextAttrs` and `extraTextKeys`: props and object keys of its own components that carry visible text (desktop: `desc`, `sub`, `emptyMessage`, …), so they are checked like `aria-label`.

Mobile also lists its own text props (`accessibilityLabel`, `accessibilityHint`, `confirmLabel`, …) in `extraTextAttrs` / `extraTextKeys`.
