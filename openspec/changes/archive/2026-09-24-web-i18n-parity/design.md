## Context

See `proposal.md` for background and motivation. The desktop application (`apps/desktop`) supports full English/Spanish internationalization using `i18next` and `react-i18next` with dictionary definitions (`en.json`, `es.json`), an `i18n.ts` service, a language selector in Settings, and language preference persisted in localStorage via `settingsStore`.

The web application (`apps/web`) currently runs on Next.js 15 App Router and React 19. It hardcodes all strings in English across navigation and views, lacks `i18next` / `react-i18next` dependencies, and does not have `language` state or controls in `settingsStore` or `apps/web/src/app/settings/page.tsx`.

## Goals / Non-Goals

**Goals:**
- Provide full bilingual (English / Spanish) internationalization parity for the web application (`apps/web`).
- Share identical translation key structures (`nav.*`, `settings.*`, `common.*`, `achievements.*`, etc.) with desktop.
- Integrate `language: 'en' | 'es'` in `apps/web/src/stores/settingsStore.ts` with automatic persistence in `tricki-web-settings` (localStorage) and rehydration synchronization.
- Implement an in-app Language dropdown/picker in the web Settings page under the "Appearance" section matching desktop UX.
- Localize all primary web navigation routes (Sidebar) and page headers/actions using `useTranslation()`.
- Ensure zero SSR hydration mismatches in Next.js 15 App Router by configuring `react-i18next` with `useSuspense: false` and client-side initialization.

**Non-Goals:**
- Sub-path or localized routing (e.g. `/es/play`, `/en/play`) via Next.js middleware; language switching will be client-side state-driven identical to desktop.
- Translating dynamic backend entities (e.g., custom user names, user-submitted game chat messages).
- Adding languages beyond English (`en`) and Spanish (`es`) in this iteration.

## Decisions

### Decision 1: Shared Translation Catalogs via Direct Locales Module in Web
- **Choice:** Maintain locale dictionaries (`en.json`, `es.json`) in `apps/web/src/locales/` mirroring the structure of `apps/desktop/src/locales/` with common keys, bundled directly into the web client bundle.
- **Rationale:** Next.js bundler (Turbopack / Webpack) and TypeScript path resolution work seamlessly when JSON modules are within the package root without needing custom cross-package monorepo JSON exports or complex symlink resolution across operating systems.
- **Alternatives considered:**
  - *Symlinks from desktop to web locales:* Can fail or cause issues in certain CI/CD environments and Docker containers on Windows/Linux.
  - *Extracting to `@ultimate-tricki/ui` or a dedicated `@ultimate-tricki/locales` package:* Adds unnecessary monorepo build ceremony and package exports configuration for static JSON assets.

### Decision 2: Client-side i18n Initialization with `I18nProvider` in Web Root Layout
- **Choice:** Create `apps/web/src/services/i18n.ts` that initializes `i18next` with `initReactI18next`, `useSuspense: false`, and `fallbackLng: 'en'`. Wrap client components or mount an `I18nProvider` / `I18nSync` in `apps/web/src/app/layout.tsx`.
- **Rationale:** Next.js App Router renders root layouts on the server by default. Initializing `i18next` on the client and disabling suspense avoids server/client hydration mismatches when localStorage preference is loaded during hydration.
- **Alternatives considered:**
  - *Server-side cookie-based i18n negotiation:* Introduces extra latency and complexity with Next.js headers/cookies for a client-side SPA-style game interface.

### Decision 3: Single Source of Truth in `settingsStore` with `onRehydrateStorage`
- **Choice:** Add `language: 'en' | 'es'` and `setLanguage(lang)` to `apps/web/src/stores/settingsStore.ts`, invoking `setAppLanguage(lang)` both when `setLanguage` is called and upon store rehydration via `onRehydrateStorage`.
- **Rationale:** Matches the exact proven pattern used in `apps/desktop/src/stores/settingsStore.ts`. Keeps state management strictly unidirectional and ensures the user's language preference is remembered across browser sessions.
- **Alternatives considered:**
  - *Managing language solely in i18next's `localStorage` plugin:* Splits settings state across different storage keys and breaks the centralized `settingsStore` model.

### Decision 4: Phased View Refactoring with `useTranslation`
- **Choice:** Refactor high-visibility entry points first: `Sidebar.tsx`, `settings/page.tsx`, `achievements/page.tsx`, `page.tsx` (Home), followed by `lobby`, `join`, `create`, and `replays`.
- **Rationale:** Ensures immediate visible impact and parity for user navigation and settings while systematically covering all application routes.

## Risks / Trade-offs

- **[Risk] Hydration Text Flickering**: If the server renders English and the client rehydrates Spanish from localStorage, a brief flash or hydration mismatch could occur.
  - *Mitigation*: Ensure client components mount cleanly or initialize `i18next` before initial component render, using React 19 client boundaries and consistent fallback keys.
- **[Risk] Missing Translation Keys**: If new UI text is added without corresponding keys in both `en.json` and `es.json`, strings could render as key identifiers.
  - *Mitigation*: Configure `fallbackLng: 'en'` and enforce strict automated unit tests validating key parity between `en.json` and `es.json`.
