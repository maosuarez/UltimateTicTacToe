// platform.ts — Client platform detection, for shortcut labels and the app to offer.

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

export type MobileOs = 'android' | 'ios';

/** The phone or tablet system, or null on a computer and during SSR. */
export function detectMobileOs(): MobileOs | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  // iPadOS introduces itself as a Mac, but no Mac has a touch screen.
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'ios';
  return null;
}
