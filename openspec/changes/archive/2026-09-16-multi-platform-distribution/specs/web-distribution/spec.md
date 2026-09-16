## MODIFIED Requirements

### Requirement: Web Environment Detection and Degradation
The web target SHALL be a dedicated `apps/web` Next.js application, built and deployed independently of `apps/desktop` (Vercel), rather than a single Vite bundle that detects `window.__TAURI__` at runtime and degrades in place. `apps/web` SHALL use browser-native storage and Supabase for all persistence, and SHALL NOT reference Tauri APIs, Tauri plugins, or desktop-specific UI elements (e.g. native window controls) anywhere in its build.

#### Scenario: Running in standard web browser
- **GIVEN** a user opens `apps/web` in a browser
- **WHEN** the application initializes
- **THEN** it uses browser-native storage (e.g. LocalStorage/IndexedDB) and Supabase directly, with no runtime check for `window.__TAURI__` or environment-detection branch selecting a "Tauri path," and no desktop-specific UI element (e.g. native window controls) is rendered.

#### Scenario: Building the web app
- **GIVEN** `apps/web` is built for deployment
- **WHEN** the build output is inspected
- **THEN** it contains no reference to `@tauri-apps/*` or `window.__TAURI__`.
