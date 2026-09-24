## Context

See `proposal.md` for background and motivation.

In the desktop app (`apps/desktop`), theme synchronization is handled in `App.tsx`:
```typescript
useEffect(() => {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.setAttribute('data-theme', 'dark');
  } else if (theme === 'light') {
    root.setAttribute('data-theme', 'light');
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  }
}, [theme]);
```
And `[data-theme="light"]` overrides are defined in `apps/desktop/src/styles/globals.css`.

In `apps/web`:
- `apps/web/src/stores/settingsStore.ts` defines and persists `theme: 'dark' | 'light' | 'system'` under localStorage key `tricki-web-settings`.
- `apps/web/src/hooks/useSettingsDomSync.ts` synchronizes `density`, `colorX`, `colorO`, and `reduceMotion` to `document.documentElement`, but completely omits `theme`.
- `apps/web/src/app/globals.css` does not include `[data-theme="light"]` token overrides.

## Goals / Non-Goals

**Goals:**
- Elevate `[data-theme="light"]` tokens to `@ultimate-tricki/ui/tokens.css` so both desktop and web inherit identical design system tokens from a single source of truth.
- Update `apps/web/src/hooks/useSettingsDomSync.ts` to subscribe to `theme` from `useSettingsStore` and set `data-theme="light"` or `data-theme="dark"` on `document.documentElement`.
- Listen to OS `prefers-color-scheme` changes when `theme === 'system'` via `matchMedia.addEventListener('change', ...)`.
- Inject a lightweight inline script in `apps/web/src/app/layout.tsx` to set the `data-theme` attribute before DOM paint, eliminating flash of dark theme (FOUC) for users with light preference.
- Audit all web pages and components to guarantee 100% legibility and contrast across all views in light mode.

**Non-Goals:**
- Introducing custom user-created themes beyond dark, light, and system.
- Modifying game logic or board calculation algorithms.

## Decisions

### Decision 1: Shared Token Definition in `@ultimate-tricki/ui/tokens.css`
- **Choice**:
  Add `[data-theme="light"]` directly in `packages/ui/src/tokens.css`:
  ```css
  [data-theme="light"] {
    --bg:         #F4F4F5;
    --surface:    #FFFFFF;
    --surface-2:  #F9F9FA;
    --card:       #FFFFFF;
    --card-hi:    #F1F1F3;
    --border:     #E4E4E7;
    --border-hi:  #D4D4D8;
    --overlay:    rgba(255,255,255,.72);
    --text:       #09090B;
    --text-2:     #52525B;
    --text-3:     #A1A1AA;
    --text-dim:   #D4D4D8;
    --blue:       #2563EB;
    --blue-hi:    #3B82F6;
    --blue-dim:   rgba(37,99,235,.12);
    --red:        #DC2626;
    --red-hi:     #EF4444;
    --red-dim:    rgba(220,38,38,.12);
    --green:      #16A34A;
    --amber:      #D97706;
    --error:      #B91C1C;
    --violet:     #7C3AED;
    --rose:       #E11D48;
    --shadow-sm:  0 1px 2px rgba(0,0,0,.08);
    --shadow-md:  0 4px 12px rgba(0,0,0,.1);
    --shadow-lg:  0 12px 32px rgba(0,0,0,.14);
  }
  ```
- **Rationale**: Keeps tokens DRY. Any consumer importing `@ultimate-tricki/ui/tokens.css` gets both dark (default on `:root`) and light mode tokens out of the box.

### Decision 2: System Color Scheme Media Listener in `useSettingsDomSync`
- **Choice**:
  When `theme === 'system'`, attach a change event listener to `window.matchMedia('(prefers-color-scheme: dark)')` to dynamically update `data-theme` when the operating system switches between light and dark without requiring page reload.
- **Rationale**: Provides native OS parity on modern browsers.

### Decision 3: Pre-Hydration Anti-FOUC Script
- **Choice**:
  In `apps/web/src/app/layout.tsx`:
  ```html
  <script
    dangerouslySetInnerHTML={{
      __html: `
        try {
          const raw = localStorage.getItem('tricki-web-settings');
          const theme = raw ? JSON.parse(raw)?.state?.theme : 'dark';
          const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
          document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        } catch (_) {}
      `,
    }}
  />
  ```
- **Rationale**: Next.js renders initial HTML server-side. Without pre-hydration execution, a light-mode user would briefly see dark mode background before React hydration initializes the store.

## Risks / Trade-offs

- **[Risk]**: Hydration mismatch warnings in React 19 due to the inline script modifying `data-theme` on `<html>`.
  - **Mitigation**: Add `suppressHydrationWarning` on the `<html lang="en">` tag in `apps/web/src/app/layout.tsx`, which is the official Next.js recommendation for theme attributes.
