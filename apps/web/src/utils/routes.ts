// Routes the web app renders, shared by the auth gate and the page titles.

/** Opened from an auth redirect or email: they render before, or without, a session. */
export const PUBLIC_AUTH_ROUTES = ['/auth/callback', '/reset-password', '/confirmed'];

const STATIC_TITLES: Record<string, string> = {
  '/': 'home',
  '/create': 'create',
  '/join': 'join',
  '/lobby': 'lobby',
  '/play': 'play',
  '/friends': 'friends',
  '/history': 'history',
  '/ranking': 'ranking',
  '/replays': 'replays',
  '/profile': 'profile',
  '/achievements': 'achievements',
  '/account': 'account',
  '/settings': 'settings',
  '/reset-password': 'resetPassword',
  '/confirmed': 'confirmed',
  '/auth/callback': 'authCallback',
};

const DYNAMIC_TITLES: Array<[RegExp, string]> = [
  [/^\/replays\/[^/]+$/, 'replay'],
  [/^\/profile\/[^/]+$/, 'profile'],
];

/** The `pageTitle.*` key naming the route, or null for an address the app does not have. */
export function pageTitleKey(pathname: string): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return STATIC_TITLES[path] ?? DYNAMIC_TITLES.find(([re]) => re.test(path))?.[1] ?? null;
}
