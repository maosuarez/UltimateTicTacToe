# Desktop Auto-Update

How the desktop app updates itself in place, and why it is unaffected by the compressed `.zip` downloads offered on the web.

## Flow

1. **Check** — `useAppUpdater` (`apps/desktop/src/hooks/useAppUpdater.ts`) calls `check()` from `@tauri-apps/plugin-updater` on mount and from Settings › Application.
2. **Manifest** — the plugin polls the single endpoint in `apps/desktop/src-tauri/tauri.conf.json` → `plugins.updater.endpoints`: `https://ultimate-tic-tac-toe-web-eight.vercel.app/api/updater-manifest`.
3. **Build manifest** — `apps/web/src/app/api/updater-manifest/route.ts` reads the latest GitHub release, keeps only `.sig` assets, strips `.sig` to get the bundle name, and maps it with `classifyPlatform` (`apps/web/src/services/github.service.ts`):
   | Platform key | Bundle |
   |---|---|
   | `windows-x86_64` | `*-setup.exe` (Tauri v2) or `*.nsis.zip` (v1-compat) |
   | `darwin-aarch64` | `*.app.tar.gz` |
   | `linux-x86_64` | `*.AppImage` |
   Bundle URLs point to `/api/download-release/<tag>/<bundle>`, which proxies the private GitHub asset.
4. **Verify & install** — `downloadAndInstall()` downloads the bundle, verifies its Minisign signature against `plugins.updater.pubkey`, installs in place, then `relaunch()` restarts into the new version.

## Independence from web `.zip` downloads

The release workflow (`.github/workflows/release.yml`) uploads **both** the raw signed artifacts with their `.sig` files **and** compressed copies for browsers (`*-setup.zip`, `*.dmg.zip`, `*.tar.gz`). The compressed copies:

- have **no `.sig` companion**, so they never enter the manifest; and
- do **not** match any `classifyPlatform` pattern even if one were signed.

This is covered by `apps/web/src/services/__tests__/github.classifyPlatform.test.ts`. The web download path (`/api/latest-release` + `preferCompressedDownloads`) and the updater path therefore never select each other's assets.

## Failure behavior

- A non-2xx manifest response (e.g. transient GitHub failure → `502`) is treated by the plugin as "no update", so the app keeps running the installed version.
- A signature mismatch aborts installation; Settings › Application shows the error state.

## Requirements to keep this working

- Keep `bundle.createUpdaterArtifacts: true` in `tauri.conf.json`.
- Release builds must be signed with the private key matching `plugins.updater.pubkey` (`TAURI_SIGNING_PRIVATE_KEY` in CI).
- Never delete the raw `.exe` / `.app.tar.gz` / `.AppImage` or their `.sig` files from a release, even though the web serves the compressed copies.
