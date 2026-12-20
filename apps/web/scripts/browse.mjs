// Shared by check-layout.mjs and check-a11y.mjs: opens every route of the web
// app, signed in and signed out, against a faked Supabase.
//
// Run the web app with any NEXT_PUBLIC_SUPABASE_* values first. Environment:
// BASE_URL (default http://localhost:3000) and CHROMIUM_PATH. --lang en|es picks the interface language (default en). Playwright is not
// a dependency of the repository: install it anywhere and point NODE_PATH to
// that node_modules folder.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fakeBroker, handleSupabase, MATCH_ID, FRIEND_ID } from './layout-fixtures.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

// Texts the script clicks or waits for, per interface language (--lang en|es).
const TEXT = {
  en: {
    guest: 'Guest', continueGuest: /continue as guest/i, createAccount: 'Create Account', privateRoom: 'Private Room', casual: /^Casual,/,
    pending: /verifying session|loading|checking|connecting/i,
    tabs: ['Appearance', 'Audio', 'Gameplay', 'Accessibility', 'Account', 'Application', 'Developer'],
  },
  es: {
    guest: 'Invitado', continueGuest: /continuar como invitado/i, createAccount: 'Crear Cuenta', privateRoom: 'Sala Privada', casual: /^Casual,/,
    pending: /verificando|cargando|comprobando|conectando/i,
    tabs: ['Apariencia', 'Audio', 'Juego', 'Accesibilidad', 'Cuenta', 'Aplicación', 'Desarrollador'],
  },
};
/** Value of a command line option. */
export const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
export const LANG = arg('--lang') ?? 'en';
if (!TEXT[LANG]) throw new Error(`--lang must be one of ${Object.keys(TEXT).join(', ')}`);
const L = TEXT[LANG];

const LOGIN_ROUTES = ['/login', '/login?signup', '/login?guest', '/reset-password', '/confirmed', '/auth/callback', '/page-that-does-not-exist'];
const SETTINGS_TABS = L.tabs;
const APP_ROUTES = [
  '/', '/create', '/create#private', '/join', '/lobby', '/friends', '/history', '/ranking', '/replays', `/replays/${MATCH_ID}`,
  '/profile', `/profile/${FRIEND_ID}`, '/achievements', '/account',
  ...SETTINGS_TABS.map((tab) => `/settings#${tab}`),
  '/play', '/lobby#room', '/play#match',
];

const settle = async (page) => {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(() => document.fonts.ready.then(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {})))));
};

async function login(page) {
  await page.goto(`${BASE}/`);
  await page.getByText(L.guest, { exact: true }).click();
  await page.getByRole('button', { name: L.continueGuest }).click();
  await page.locator('.main').waitFor();
}

async function visit(page, route) {
  const [path, state] = route.split('#');
  if (route.startsWith('/login')) {
    await page.goto(`${BASE}/`);
    const tab = route.split('?')[1];
    if (tab === 'guest') await page.getByText(L.guest, { exact: true }).click();
    if (tab === 'signup') await page.getByText(L.createAccount, { exact: true }).first().click();
  } else if (state === 'match') {
    await page.goto(`${BASE}/create`);
    await page.locator('button.btn.primary.lg').click();
    await page.waitForURL('**/play');
    for (let i = 0; i < 4; i++) await page.evaluate(() => [...document.querySelectorAll('[data-testid^="cell-"]')].find((c) => c.style.cursor === 'pointer')?.click());
  } else if (state === 'private') {
    await page.goto(`${BASE}/create`);
    await page.locator('.main').getByText(L.privateRoom, { exact: true }).first().click();
    await page.getByRole('radio', { name: L.casual }).waitFor();
  } else if (state === 'room') {
    await page.goto(`${BASE}/create`);
    await page.locator('.main').getByText(L.privateRoom, { exact: true }).first().click();
    await page.locator('button.btn.primary.lg').click();
    await page.waitForURL('**/lobby');
  } else {
    await page.goto(BASE + path);
    await page.locator('.main, .is-fullscreen').waitFor();
    if (path === '/settings') { await settle(page); await page.locator('.main').getByText(state, { exact: true }).first().click(); }
  }
  await settle(page);
  // Nothing is audited while a session check or a request is pending.
  await page.waitForFunction((source) => !new RegExp(source, 'i').test(document.body.innerText), L.pending.source, { timeout: 20000 });
  await settle(page);
}

/**
 * Calls `inspect(page)`, which returns a list of problems, on every route at
 * each width. Prints them and ends the process with an error if there is any.
 * Honors --only /friends,/settings and --shots dir.
 */
export async function checkRoutes(widths, inspect) {
  const only = arg('--only')?.split(',');
  const shots = arg('--shots');
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  let failures = 0;

  const runGroup = async (width, allRoutes, signedIn) => {
    const routes = allRoutes.filter((r) => !only || only.some((o) => r === o || r.startsWith(`${o}#`) || r.startsWith(`${o}?`)));
    if (routes.length === 0) return;
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 740 : 800 }, reducedMotion: 'reduce', locale: LANG === 'es' ? 'es-ES' : 'en-US' });
    // A saved choice, as if made in Settings; the language detection has its own tests.
    await context.addInitScript((lang) => localStorage.setItem('tricki-web-settings', JSON.stringify({ state: { language: lang, languageChosen: true }, version: 1 })), LANG);
    await context.route(/\/(auth|rest|realtime)\/v1\//, handleSupabase);
    await fakeBroker(context);
    await context.route(/fonts\.googleapis\.com/, (r) => r.abort());
    const page = await context.newPage();
    if (signedIn) await login(page);
    for (const route of routes) {
      let problems;
      try {
        await visit(page, route);
        problems = await inspect(page);
      } catch (err) { problems = [`could not load: ${err.message.split('\n')[0]}`]; }
      if (shots) await page.screenshot({ path: `${shots}/${width}${route.replace(/[/?#]/g, '_')}.png` });
      failures += problems.length;
      console.log(`${problems.length ? 'FAIL' : 'ok  '} ${width} ${route}`);
      for (const p of problems) console.log(`       ${p}`);
    }
    await context.close();
  };

  for (const width of widths) await Promise.all([runGroup(width, LOGIN_ROUTES, false), runGroup(width, APP_ROUTES, true)]);
  await browser.close();
  console.log(failures ? `\n${failures} problems` : '\nNo problems');
  process.exit(failures ? 1 : 0);
}
