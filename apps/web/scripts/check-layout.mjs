#!/usr/bin/env node
// Loads every route at several widths against a faked Supabase and fails when a
// page scrolls sideways or a control or text is covered by another one.
//
//   1. Run the web app with any NEXT_PUBLIC_SUPABASE_* values.
//   2. node apps/web/scripts/check-layout.mjs [--only /friends,/settings] [--widths 360,768] [--shots dir]
//
// Environment: BASE_URL (default http://localhost:3000) and CHROMIUM_PATH.
// Playwright is not a dependency of the repository: install it anywhere and
// point NODE_PATH to that node_modules folder.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fakeBroker, handleSupabase, MATCH_ID, FRIEND_ID } from './layout-fixtures.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const widths = (arg('--widths') ?? '360,390,768,1024').split(',').map(Number);
const only = arg('--only')?.split(',');
const shots = arg('--shots');
if (shots) mkdirSync(shots, { recursive: true });

const LOGIN_ROUTES = ['/login', '/login?signup', '/login?guest', '/reset-password', '/confirmed', '/auth/callback'];
const SETTINGS_TABS = ['Appearance', 'Audio', 'Gameplay', 'Accessibility', 'Account', 'Application', 'Developer'];
const APP_ROUTES = [
  '/', '/create', '/join', '/lobby', '/friends', '/history', '/ranking', '/replays', `/replays/${MATCH_ID}`,
  '/profile', `/profile/${FRIEND_ID}`, '/achievements', '/account',
  ...SETTINGS_TABS.map((tab) => `/settings#${tab}`),
  '/play', '/lobby#room', '/play#match',
];

/** Runs in the page: returns the layout problems of what is on screen. */
function audit() {
  const problems = [];
  const vw = document.documentElement.clientWidth;
  const name = (el) => {
    const text = (el.innerText || el.getAttribute('title') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : ''}"${text}"`;
  };
  // No container is meant to scroll sideways, so every scrollable one counts.
  for (const el of [document.documentElement, ...document.body.querySelectorAll('*')]) {
    if (el !== document.documentElement && !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
    if (el.scrollWidth > el.clientWidth + 1) problems.push(`scrolls sideways: ${el.className || el.tagName} ${el.scrollWidth} > ${el.clientWidth}`);
  }
  const visible = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const isText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const items = [...document.body.querySelectorAll('*')].filter((el) => !el.closest('svg, script, style, nextjs-portal, [data-testid^="cell-"]')
    && (el.matches('a, button, input, select, textarea') || isText(el)) && visible(el));

  for (const el of items) {
    let target = el;
    if (el.matches('input') && el.closest('label')) target = el.closest('label');
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    let rect;
    if (el.matches('a, button, input, select, textarea')) rect = target.getBoundingClientRect();
    else { const r = document.createRange(); r.selectNodeContents(el); rect = r.getBoundingClientRect(); }
    if (rect.width < 5 || rect.height < 5) continue;
    if (rect.right > vw + 1 || rect.left < -1) {
      // Text cut with an ellipsis is contained by an ancestor that does fit.
      const clip = [el, el.parentElement].find((p) => getComputedStyle(p).textOverflow === 'ellipsis');
      if (!clip || clip.getBoundingClientRect().right > vw + 1) { problems.push(`outside the window: ${name(el)} ${Math.round(rect.left)}..${Math.round(rect.right)}`); continue; }
    }
    let box = { l: rect.left, t: rect.top, r: rect.right, b: rect.bottom };
    for (let p = el; p; p = p.parentElement) {
      if (getComputedStyle(p).overflow === 'visible') continue;
      const c = p.getBoundingClientRect();
      box = { l: Math.max(box.l, c.left), t: Math.max(box.t, c.top), r: Math.min(box.r, c.right), b: Math.min(box.b, c.bottom) };
    }
    if (box.r - box.l < 4 || box.b - box.t < 4) { problems.push(`hidden by its container: ${name(el)}`); continue; }
    const xs = [box.l + 3, (box.l + box.r) / 2, box.r - 3], ys = [box.t + 3, (box.t + box.b) / 2, box.b - 3];
    for (const [x, y] of xs.flatMap((x) => ys.map((y) => [x, y]))) {
      const top = document.elementFromPoint(x, y);
      if (!top || top.closest('nextjs-portal') || target.contains(top) || top.contains(target)) continue;
      if (top.closest('svg') && top.closest('svg').parentElement.contains(target)) continue;
      // Status dots and marks sit on top of their avatar or card on purpose.
      const over = top.getBoundingClientRect();
      if (!top.innerText && over.width <= 34 && over.height <= 34) continue;
      problems.push(`covered: ${name(el)} by ${name(top)}`);
      break;
    }
  }
  document.querySelector('.main')?.scrollTo(0, 0);
  if (!document.querySelector('.main, .is-fullscreen')?.innerText.trim()) problems.push('blank page');
  return [...new Set(problems)];
}

const settle = async (page) => {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(() => document.fonts.ready.then(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {})))));
};

async function login(page) {
  await page.goto(`${BASE}/`);
  await page.getByText('Guest', { exact: true }).click();
  await page.getByRole('button', { name: /continue as guest/i }).click();
  await page.locator('.main').waitFor();
}

async function visit(page, route) {
  const [path, state] = route.split('#');
  if (route.startsWith('/login')) {
    await page.goto(`${BASE}/`);
    const tab = route.split('?')[1];
    if (tab === 'guest') await page.getByText('Guest', { exact: true }).click();
    if (tab === 'signup') await page.getByText('Create Account', { exact: true }).first().click();
  } else if (state === 'match') {
    await page.goto(`${BASE}/create`);
    await page.locator('button.btn.primary.lg').click();
    await page.waitForURL('**/play');
    for (let i = 0; i < 4; i++) await page.evaluate(() => [...document.querySelectorAll('[data-testid^="cell-"]')].find((c) => c.style.cursor === 'pointer')?.click());
  } else if (state === 'room') {
    await page.goto(`${BASE}/create`);
    await page.locator('.main').getByText('Private Room', { exact: true }).first().click();
    await page.locator('button.btn.primary.lg').click();
    await page.waitForURL('**/lobby');
  } else {
    await page.goto(BASE + path);
    await page.locator('.main, .is-fullscreen').waitFor();
    if (path === '/settings') { await settle(page); await page.locator('.main').getByText(state, { exact: true }).first().click(); }
  }
  await settle(page);
  // Nothing is audited while a session check or a request is pending.
  await page.waitForFunction(() => !/verifying session|loading|checking|connecting/i.test(document.body.innerText), null, { timeout: 20000 });
  await settle(page);
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failures = 0;
const runGroup = async (width, routes, signedIn) => {
  const context = await browser.newContext({ viewport: { width, height: width < 768 ? 740 : 800 }, reducedMotion: 'reduce' });
  await context.route(/\/(auth|rest|realtime)\/v1\//, handleSupabase);
  await fakeBroker(context);
  await context.route(/fonts\.googleapis\.com/, (r) => r.abort());
  const page = await context.newPage();
  if (signedIn) await login(page);
  for (const route of routes) {
    let problems;
    try {
      await visit(page, route);
      problems = await page.evaluate(audit);
    } catch (err) { problems = [`could not load: ${err.message.split('\n')[0]}`]; }
    if (shots) await page.screenshot({ path: `${shots}/${width}${route.replace(/[/?#]/g, '_')}.png` });
    failures += problems.length;
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${width} ${route}`);
    for (const p of problems) console.log(`       ${p}`);
  }
  await context.close();
};
for (const width of widths) {
  const wanted = (routes) => routes.filter((r) => !only || only.some((o) => r === o || r.startsWith(`${o}#`) || r.startsWith(`${o}?`)));
  await Promise.all([runGroup(width, wanted(LOGIN_ROUTES), false), wanted(APP_ROUTES).length ? runGroup(width, wanted(APP_ROUTES), true) : null]);
}
await browser.close();
console.log(failures ? `\n${failures} layout problems` : '\nNo layout problems');
process.exit(failures ? 1 : 0);
