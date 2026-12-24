#!/usr/bin/env node
// Runs axe (WCAG 2 A and AA, plus best practices such as landmarks) on the
// desktop screens, dialogs and Settings sections in the dark and light themes,
// and requires one <h1> per screen.
//
//   node apps/desktop/scripts/check-a11y.mjs [--only login,settings] [--shots dir] [--lang en|es]
//
// The desktop app runs in a browser against the Vite dev server (`pnpm dev` in
// apps/desktop, with any VITE_SUPABASE_* values), with a faked Supabase and a
// stubbed Tauri IPC, so it needs no native build. Environment: DESKTOP_URL
// (default http://localhost:1420) and CHROMIUM_PATH. Playwright is not a
// dependency of the repository: install it anywhere and point NODE_PATH to
// that node_modules folder. The AI Builder canvas (.react-flow) is left out: it needs its
// own design.
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fakeBroker, handleSupabase, FRIEND_ID, MATCH_ID } from '../../web/scripts/layout-fixtures.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BASE = process.env.DESKTOP_URL ?? 'http://localhost:1420';
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const only = arg('--only')?.split(',');
const lang = arg('--lang') ?? 'en';
const shots = arg('--shots');
const locale = JSON.parse(readFileSync(new URL(`../src/locales/${lang}.json`, import.meta.url), 'utf8'));
/** Interface text of the language under test, by locale key. */
const L = (key) => key.split('.').reduce((node, part) => node?.[part], locale);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rx = (key, exact = false) => new RegExp(exact ? `^${esc(L(key))}$` : esc(L(key)), 'i');
if (shots) mkdirSync(shots, { recursive: true });

const SETTINGS = ['appearance', 'audio', 'gameplay', 'a11y', 'account', 'application', 'developer'];

/** Replaces the Tauri bridge: commands answer with an empty list, `null` or a fixed value. */
const tauriStub = () => {
  let n = 0;
  window.__TAURI_INTERNALS__ = {
    transformCallback: () => ++n, unregisterCallback() {},
    metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
    invoke: async (cmd) => (cmd === 'plugin:app|version' ? '0.10.0' : /list|get_current/.test(cmd) ? [] : null),
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
};

const nav = (page, key) => page.locator('.nav-item', { hasText: L(key) }).first().click();
const main = (page) => page.locator('.main');
const idle = (page) => page.waitForTimeout(500);
const open = async (page, key) => { await nav(page, key); await idle(page); };
const click = (page, name, scope = page) => scope.getByRole('button', { name }).first().click();
const pickCreate = async (page, mode) => { await open(page, 'nav.createGame'); await page.getByText(L(`create.modes.${mode}`), { exact: true }).first().click(); };
const startLocal = async (page) => {
  await open(page, 'nav.createGame');
  await page.locator('button.btn.primary.lg').click();
  await page.getByTestId('cell-4-4').waitFor();
};
const play = async (page, n) => {
  for (let i = 0; i < n; i++) {
    await page.evaluate(() => [...document.querySelectorAll('[data-testid^="cell-"][aria-disabled="false"]')][0]?.click());
    await page.waitForTimeout(40);
  }
};
const closeDialog = (page) => page.keyboard.press('Escape');

const LIVE_MATCH = {
  id: '11111111-0000-4000-8000-000000000001', playerXId: '00000000-0000-4000-8000-0000000000b2', playerOId: '00000000-0000-4000-8000-0000000000c3',
  playerXName: 'TheUltimateChampion', playerOName: 'Mao', currentTurn: 'x', timeRemainingX: 300, timeRemainingO: 300, lastTurnStartedAt: '2026-12-24T00:00:00Z',
  isRated: true, moveCount: 0, moves: [],
};

/** Screens and dialogs, in the order they are reached; each leaves the app ready for the next. */
const SCENES = [
  ['home', async (page) => open(page, 'nav.home')],
  ...[['local', 'local'], ['ai', 'against-ai'], ['online', 'online'], ['private', 'private-room']].map(([mode, name]) => [`create-${name}`, async (page) => pickCreate(page, mode)]),
  ['join', async (page) => open(page, 'nav.joinGame')],
  ['friends', async (page) => open(page, 'nav.friends')],
  ['history', async (page) => open(page, 'nav.history')],
  ['ranking', async (page) => open(page, 'nav.ranking')],
  ['profile', async (page) => open(page, 'nav.profile')],
  ['profile-friend', async (page) => { await open(page, 'nav.friends'); await page.getByTitle(L('friends.viewProfile')).first().click(); await idle(page); }],
  ['achievements', async (page) => open(page, 'nav.achievements')],
  ['tournament', async (page) => open(page, 'nav.tournament')],
  ['tournament-local', async (page) => { await main(page).getByRole('tab', { name: L('tournament.modes.local') }).click(); await idle(page); }],
  ['dialog-tournament-create', async (page) => {
    await main(page).getByRole('tab', { name: L('tournament.modes.online') }).click();
    await click(page, rx('tournament.lobby.create'), main(page));
    await idle(page);
  }],
  ['ai-builder', async (page) => { await closeDialog(page); await open(page, 'nav.aiBuilder'); }],
  ['dialog-builder-guide', async (page) => { await click(page, rx('builder.guide.open'), main(page)); await idle(page); }],
  ['dialog-builder-library', async (page) => { await closeDialog(page); await click(page, rx('builder.library.title'), main(page)); await idle(page); }],
  ['builder-lab', async (page) => { await closeDialog(page); await click(page, rx('builder.lab.open'), main(page)); await idle(page); }],
  ...SETTINGS.map((tab) => [`settings-${tab === 'a11y' ? 'accessibility' : tab}`, async (page) => {
    await page.keyboard.press('s');
    await idle(page);
    await main(page).getByText(L(`settings.sections.${tab}`), { exact: true }).first().click();
    await idle(page);
  }]),
  ['developer-agents', async (page) => {
    await page.keyboard.press('s');
    await main(page).getByText(L('settings.sections.developer'), { exact: true }).first().click();
    await main(page).getByRole('switch').first().click();
    await click(page, rx('common.open', true), main(page));
    await idle(page);
  }],
  // The same account in a match on another device.
  ['live-match', async (page) => {
    await page.route('**/rpc/get_active_match', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: LIVE_MATCH }));
    await open(page, 'nav.home');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.getByTestId('live-match').waitFor();
  }],
  ['dialog-live-match', async (page) => { await open(page, 'nav.createGame'); await page.keyboard.press('Control+Enter'); await page.getByRole('dialog').waitFor(); }],
  ['game', async (page) => {
    await closeDialog(page);
    await page.unroute('**/rpc/get_active_match');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.getByTestId('live-match').waitFor({ state: 'detached' });
    await startLocal(page); await play(page, 3); }],
  ['dialog-quick-settings', async (page) => { await click(page, rx('game.options', true), main(page)); await idle(page); }],
  ['dialog-resign', async (page) => { await closeDialog(page); await click(page, rx('game.resign'), main(page)); await idle(page); }],
  ['dialog-shortcuts', async (page) => { await closeDialog(page); await page.keyboard.press('Shift+?'); await idle(page); }],
  ['dialog-active-match', async (page) => { await closeDialog(page); await page.keyboard.press('c'); await idle(page); }],
  ['dialog-signout', async (page) => {
    await closeDialog(page);
    await page.keyboard.press('s');
    await main(page).getByText(L('settings.sections.account'), { exact: true }).first().click();
    await click(page, rx('nav.signOut'), main(page));
    await idle(page);
  }],
  ['result', async (page) => {
    await closeDialog(page);
    await open(page, 'nav.play');
    // Always the first cell that can be played: a game that ends in at most 81 moves.
    for (let n = 0; n < 90 && !(await page.getByRole('dialog').count()); n++) await play(page, 1);
    await page.getByRole('dialog').waitFor();
    await idle(page);
  }],
  ['replay', async (page) => { await click(page, rx('result.viewReplay'), page.getByRole('dialog')); await idle(page); }],
  ['stored-replay', async (page) => { await open(page, 'nav.history'); await page.locator('.match-card').first().click(); await idle(page); }],
  ['dialog-login', async (page) => {
    await page.keyboard.press('s');
    await main(page).getByText(L('settings.sections.account'), { exact: true }).first().click();
    await click(page, rx('nav.signOut'), main(page));
    await page.getByRole('dialog').getByRole('button', { name: rx('nav.signOut', true) }).click();
    await idle(page);
    await page.getByText(L('auth.guest'), { exact: true }).first().click();
    await page.getByRole('button', { name: rx('auth.continueGuest') }).click();
    await page.locator('.nav-item').first().waitFor();
    await idle(page);
    await page.keyboard.press('s');
    await main(page).getByText(L('settings.sections.account'), { exact: true }).first().click();
    await click(page, rx('auth.signIn'), main(page));
    await idle(page);
  }],
  ['lobby', async (page) => { await closeDialog(page); await pickCreate(page, 'private'); await page.locator('button.btn.primary.lg').click(); await idle(page); }],
];

async function audit(page, theme) {
  await page.evaluate(async (t) => {
    document.documentElement.setAttribute('data-theme', t);
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    await Promise.all(document.getAnimations()
      .filter((a) => a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {})));
  }, theme);
  return page.evaluate(async (t) => {
    const { violations } = await window.axe.run({ exclude: [['.react-flow']] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] });
    return violations.flatMap((v) => v.nodes.map((n) => {
      const color = n.any.find((c) => c.id === 'color-contrast')?.data;
      return `${t} ${v.id}: ${n.html.slice(0, 110)}${color ? ` (${color.fgColor} on ${color.bgColor}: ${color.contrastRatio})` : ''}`;
    }));
  }, theme);
}

async function inspect(page, name) {
  await page.evaluate(axeSource);
  const problems = [...await audit(page, 'dark'), ...await audit(page, 'light')];
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  const headings = await page.locator('h1:visible').count();
  if (headings !== 1) problems.push(`${headings} <h1> elements`);
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
  return problems;
}

async function newPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  await context.addInitScript(tauriStub);
  // The language is the saved preference, as for an existing user.
  await context.addInitScript((language) => localStorage.setItem('tricki-settings', JSON.stringify({ state: { language }, version: 0 })), lang);
  await context.route(/\/(auth|rest|realtime)\/v1\//, handleSupabase);
  await fakeBroker(context);
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await context.route('**/api/mqtt-token', (r) => (r.request().method() === 'OPTIONS'
    ? r.fulfill({ status: 204, headers: cors })
    : r.fulfill({ headers: cors, json: { host: 'broker.test', wsPort: 443, wsPath: '/mqtt', username: 'u', token: 't', expiresAt: Date.now() + 3600e3 } })));
  await context.route(/fonts\.googleapis\.com/, (r) => r.abort());
  const page = await context.newPage();
  await page.goto(BASE);
  return page;
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failures = 0;
const report = (name, problems) => {
  failures += problems.length;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}`);
  for (const p of problems) console.log(`       ${p}`);
};
const wanted = (name) => !only || only.some((o) => name === o || name.startsWith(`${o}-`));
const attempt = async (name, run, page) => {
  try { report(name, await run()); } catch (err) {
    report(name, [`could not load: ${err.message.split('\n')[0]}`]);
    if (shots && page) await page.screenshot({ path: `${shots}/${name}-error.png` });
  }
};

// Signed out: the three tabs of the login screen.
{
  const page = await newPage(browser);
  await page.getByText(L('auth.signIn'), { exact: true }).first().waitFor();
  for (const [name, tab] of [['login', L('auth.signIn')], ['login-signup', L('auth.createAccount')], ['login-guest', L('auth.guest')]]) {
    if (!wanted(name)) continue;
    await attempt(name, async () => { await page.getByText(tab, { exact: true }).first().click(); await idle(page); return inspect(page, name); }, page);
  }
  await page.context().close();
}

// Signed in with an email account.
{
  const page = await newPage(browser);
  await page.getByText(L('auth.signIn'), { exact: true }).first().waitFor();
  await page.locator('#login-email').fill('ada@example.com');
  await page.locator('input[type="password"]').first().fill('secret-pass-1');
  await page.locator('form button[type="submit"]').first().click();
  await page.locator('.nav-item').first().waitFor();
  await idle(page);
  for (const [name, scene] of SCENES) {
    if (!wanted(name)) continue;
    await attempt(name, async () => { await scene(page); return inspect(page, name); }, page);
  }
  await page.context().close();
}

await browser.close();
console.log(failures ? `\n${failures} problems` : '\nNo problems');
process.exit(failures ? 1 : 0);
void FRIEND_ID; void MATCH_ID;
