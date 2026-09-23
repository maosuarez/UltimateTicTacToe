## Context

See `proposal.md` for the motivation to support multiple languages. The Ultimate Tic Tac Toe application is distributed across three targets: desktop (Tauri), web (Vite/Browser), and mobile (React Native/Expo). Because it is a unified React codebase, we can adopt a single frontend i18n toolchain, but we must handle user preference persistence differently for each platform (Tauri store, web localStorage, mobile AsyncStorage). 

## Goals / Non-Goals

**Goals:**
- Centralize translation dictionaries (JSON) and load them efficiently in React.
- Ensure the language setting is global and propagates instantly to all UI components.
- Abstract the storage of the language preference so that it works seamlessly across desktop, web, and mobile.

**Non-Goals:**
- We will not localize backend error messages generated in Rust/Supabase (they remain internal/dev-facing or map to UI codes).
- We are not implementing automatic locale detection based on IP/browser in the first phase; we will default to English and allow explicit user selection.

## Decisions

**1. i18n Framework: `i18next` + `react-i18next`**
- *Rationale*: It is the industry standard for React apps, supports nested namespaces, variable interpolation, and integrates smoothly with Zustand or pure React contexts.
- *Alternatives Considered*: `next-intl` (too tightly coupled to Next.js), React Intl (FormatJS - more boilerplate, less flexible external loading).

**2. Preference Persistence: Zustand with conditional Storage Engine**
- *Rationale*: We will create a `useSettingsStore` (if not existing) in Zustand, wrapped with the `persist` middleware. We will define a custom storage adapter that resolves to Tauri Store API when running in Tauri, `localStorage` when on the web, and `AsyncStorage` when on mobile.
- *Alternatives Considered*: Storing preference only in `i18next-browser-languagedetector`. This plugin doesn't neatly bridge to Tauri's native storage or React Native cleanly without custom plugins anyway, so a Zustand approach keeps state unified.

**3. Rollout Strategy**
- *Rationale*: Since the desktop client is the primary focus, we'll start by hooking up the desktop components (Navigation, Settings, Game UI). Once the foundation is solid, we'll ensure the storage adapter polyfills correctly for the Web build, and finally ensure the Mobile layout doesn't break with variable text lengths.

## Risks / Trade-offs

- [Risk] **Text Expansion**: UI layouts designed for English might break or overflow when translated to languages with longer strings (like Spanish or German).
  - *Mitigation*: We will use Flexbox/Tailwind smartly, avoiding fixed widths for buttons and labels. We will test UI bounds thoroughly on mobile and desktop.
- [Risk] **Performance Overhead**: Loading massive JSON translation files might increase initial bundle size.
  - *Mitigation*: We will split translations by namespaces (e.g., `common.json`, `game.json`, `settings.json`) if the files get too large, although initially a single file per language is acceptable for a game of this size.
