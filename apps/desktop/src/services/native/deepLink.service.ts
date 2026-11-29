// deepLink.service.ts — OAuth browser round-trip for the desktop app
// (add-oauth-social-login). Opens the provider page in the system browser and
// resolves with the first tricki://auth/callback URL the OS hands back
// (tauri-plugin-deep-link; tauri-plugin-single-instance forwards it to this
// window when the OS launches a second process).

import { onOpenUrl } from '@tauri-apps/plugin-deep-link';
import { openUrl } from '@tauri-apps/plugin-opener';

export const OAUTH_REDIRECT_URL = 'tricki://auth/callback';

/** How long to wait for the browser to come back before treating it as cancelled. */
export const OAUTH_CALLBACK_TIMEOUT_MS = 5 * 60_000;

let cancelPending: (() => void) | null = null;

/**
 * Opens `authUrl` in the system browser and resolves with the callback URL, or
 * `null` when cancelled (cancelOAuthCallbackWait) or timed out. Only one wait
 * runs at a time; starting a new one cancels the previous.
 */
export async function openAndAwaitOAuthCallback(
  authUrl: string,
  timeoutMs: number = OAUTH_CALLBACK_TIMEOUT_MS,
): Promise<string | null> {
  cancelPending?.();
  let settle: (url: string | null) => void = () => {};
  const result = new Promise<string | null>((resolve) => { settle = resolve; });

  const unlisten = await onOpenUrl((urls) => {
    const hit = urls.find((u) => u.startsWith(OAUTH_REDIRECT_URL));
    if (hit) settle(hit);
  });
  const timer = setTimeout(() => settle(null), timeoutMs);
  cancelPending = () => settle(null);

  try {
    await openUrl(authUrl);
    return await result;
  } finally {
    clearTimeout(timer);
    cancelPending = null;
    unlisten();
  }
}

/** Abandons the in-flight OAuth wait (user pressed "Cancel"); it resolves `null`. */
export function cancelOAuthCallbackWait(): void {
  cancelPending?.();
}
