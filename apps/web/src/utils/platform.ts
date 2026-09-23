// platform.ts — Client platform detection for shortcut labels.

/** True on macOS (Tauri webview or browser); false during SSR. */
export function isMacPlatform(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  // userAgentData is Chromium-only and missing from lib.dom's Navigator type.
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform
    || navigator.platform
    || navigator.userAgent
    || '';
  return /mac/i.test(platform);
}
