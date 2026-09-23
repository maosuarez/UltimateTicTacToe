## 1. Web Release API & Classification

- [x] 1.1 Update `guessDirectDownloadPlatform` in `apps/web/src/app/api/latest-release/route.ts` to recognize `.zip` for Windows and prioritize compressed packages over raw `.exe`; verify via route logic.
- [x] 1.2 Update `classifyPlatform` in `apps/web/src/services/github.service.ts` to recognize Windows Tauri updater executable signatures (`setup.exe.sig` / `.exe.sig`); verify platform mapping.
- [x] 1.3 Update unit tests in `apps/web/src/components/home/__tests__/DesktopInstallBanner.test.tsx` to verify `.zip` downloads for Windows and verify with `pnpm --filter web test`.
- [x] 1.4 Extend direct-download classification to macOS (`.dmg.zip`) and Linux (`.deb.tar.gz`, `.AppImage.tar.gz`) as pure helpers in `apps/web/src/utils/desktopRelease.ts`, hiding every raw installer that has a compressed copy; cover with `src/utils/__tests__/desktopRelease.test.ts`.

## 2. CI/CD Release Packaging Automation

- [x] 2.1 Update `.github/workflows/release.yml` to package Windows `.exe` into a `.zip` archive during the release flatten step and include it in release assets; verify YAML syntax.
- [x] 2.2 Update release notes body in `.github/workflows/release.yml` with instructions on extracting the `.zip` archive on Windows; verify notes text.
- [x] 2.3 Package macOS `.dmg` into `.dmg.zip` and Linux `.deb`/`.AppImage` into `.tar.gz` (preserving the AppImage executable bit) in the release flatten step; document extraction in the release notes.

## 3. Retroactive Asset & Live Verification

- [x] 3.1 Compress local `Ultimate.Tic.Tac.Toe_0.4.0_x64-setup.exe` into `Ultimate.Tic.Tac.Toe_0.4.0_x64-setup.zip` and upload to GitHub release `v0.4.0` with `gh release upload`; verify asset presence on GitHub.
- [x] 3.2 Verify type checking and tests with `pnpm tsc --noEmit` and `pnpm --filter web test`.
- [x] 3.3 Compress `v0.4.0` macOS/Linux installers (`_aarch64.dmg.zip`, `_amd64.deb.tar.gz`, `_amd64.AppImage.tar.gz`) and upload them to GitHub release `v0.4.0` with `gh release upload`; verify asset presence on GitHub.
